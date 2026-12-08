/* ============================================================
   ZENRADIO-AI · RECOGNITION STORE
   Orchestrates one identification attempt:
     capture (stream first, mic fallback) → race all enabled
     providers in parallel → first confident match wins →
     artwork resolution via the existing artworkProvider.

   State machine:
     idle → listening → recognizing → done / noMatch / error
   Auto-identify is opt-in + rate-limited (45 s between attempts)
   and re-arms whenever nowPlaying stays empty.
   ============================================================ */

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { streamPlayer } from '../services/radio/streamPlayer'
import { captureFromMic, captureFromStream } from '../services/recognition/capture'
import { audDProvider } from '../services/recognition/providers/audd'
import { acrCloudProvider } from '../services/recognition/providers/acrcloud'
import { shazamProvider } from '../services/recognition/providers/shazam'
import { artworkProvider } from '../services/providers/artwork'
import type {
  RecognitionProvider, RecognitionProviderId, RecognitionSource, RecognizedTrack,
} from '../services/recognition/types'

const PROVIDERS: RecognitionProvider[] = [audDProvider, acrCloudProvider, shazamProvider]
const AUTO_INTERVAL_MS = 45_000

export type RecognitionPhase =
  | 'idle' | 'listening' | 'recognizing' | 'done' | 'noMatch' | 'error' | 'micDenied'

export interface RecognitionState {
  phase: RecognitionPhase
  /** Stream vs mic during listening; source that delivered a match on done. */
  source: RecognitionSource | null
  /** 0..1 capture progress while listening. */
  progress: number
  result: RecognizedTrack | null
  artworkUrl: string | null
  error: string | null
  /** Set auto-identify on/off (persisted). */
  auto: boolean
  statusText: string

  identify: (preferred?: RecognitionSource) => Promise<void>
  cancel: () => void
  reset: () => void
  setAuto: (on: boolean) => void
  configuredProviders: () => RecognitionProviderId[]
}

let inFlight = 0
let lastAutoAttempt = 0

export const useRecognition = create<RecognitionState>()(
  persist(
    (set, get) => ({
  phase: 'idle',
  source: null,
  progress: 0,
  result: null,
  artworkUrl: null,
  error: null,
  auto: false,
  statusText: '',

  identify: async (preferred = 'stream') => {
    if (get().phase === 'listening' || get().phase === 'recognizing') return
    const token = ++inFlight
    const alive = (): boolean => token === inFlight

    const providers = PROVIDERS.filter((p) => p.isConfigured())
    if (providers.length === 0) {
      set({
        phase: 'error',
        error: 'No recognition service configured. Add VITE_AUDD_TOKEN (or ACRCloud keys) to a .env file and restart the dev server.',
      })
      return
    }

    set({ phase: 'listening', source: preferred, progress: 0, result: null, artworkUrl: null, error: null, statusText: 'Listening…' })

    // ————— Capture —————
    let wav: Blob | null = null
    let durationSec = 0

    if (preferred === 'stream') {
      const streamEl = streamPlayer.element ?? null
      const cap = await captureFromStream(streamEl, 11, (p) => {
        if (alive() && !wav) set({ progress: p })
      })
      if (cap && alive()) {
        wav = cap.wav
        durationSec = cap.durationSec
        set({ source: 'stream' })
      }
    }

    if (!wav && alive()) {
      // Stream unreadable (CORS / muted) — fall back to the room mic
      set({ source: 'mic', statusText: 'Using the microphone…' })
      const mic = await captureFromMic(10, (p) => {
        if (alive()) set({ progress: p })
      })
      if (mic && alive()) {
        wav = mic.wav
        durationSec = mic.durationSec
      } else if (alive()) {
        set({
          phase: get().result ? 'done' : 'micDenied',
          error: mic ? null : 'Couldn\u2019t hear anything — the stream is silent and the microphone is unavailable.',
        })
        return
      }
    }

    if (!wav || !alive()) return

    // ————— Race —————
    if (!alive()) return
    set({ phase: 'recognizing', statusText: 'Matching against the service…' })
    const ctrl = new AbortController()
    const attempt = { wav, source: get().source ?? 'stream', durationSec } as const

    const race = providers.map(async (p): Promise<RecognizedTrack> => {
      try {
        const res = await p.recognize(attempt, ctrl.signal)
        if (res.status === 'match') return res.track
        throw new Error(res.status === 'error' ? res.message : 'no match')
      } catch (err) {
        // Aborted attempts must never settle — they'd win a Promise.any
        if (ctrl.signal.aborted) return new Promise<RecognizedTrack>(() => undefined)
        throw err
      }
    })

    const winner = await Promise.any(race).catch((): RecognizedTrack | null => null)

    if (!alive()) {
      ctrl.abort()
      return
    }

    if (winner) {
      set({ phase: 'done', result: winner, statusText: `Identified via ${winner.source}` })
      const res = await artworkProvider.resolve({ artist: winner.artist, title: winner.title })
      if (alive() && get().result === winner) {
        set({ artworkUrl: res.status === 'match' ? res.match.url : (winner.artworkUrl ?? null) })
      }
    } else {
      set({ phase: 'noMatch', statusText: 'Not identified — the song may be rare or the audio too short.' })
    }
  },

  cancel: () => {
    inFlight++
    set({ phase: get().result ? 'done' : 'idle', statusText: get().result ? 'Identified' : '' })
  },

  reset: () => {
    inFlight++
    set({ phase: 'idle', result: null, artworkUrl: null, error: null, statusText: '', progress: 0, source: null })
  },

  setAuto: (on) => set({ auto: on }),

  configuredProviders: () => PROVIDERS.filter((p) => p.isConfigured()).map((p) => p.id),
    }),
    {
      name: 'zenradio.recognition.v1',
      partialize: (s) => ({ auto: s.auto }) as Partial<RecognitionState>,
    },
  ),
)

/** Fire-and-forget guard for the auto path (rate-limited). */
export function maybeAutoIdentify(stationHasMetadata: boolean, playing: boolean): void {
  const st = useRecognition.getState()
  if (!st.auto) return
  if (stationHasMetadata || !playing) return
  if (st.phase === 'listening' || st.phase === 'recognizing' || st.phase === 'done') return
  if (Date.now() - lastAutoAttempt < AUTO_INTERVAL_MS) return
  lastAutoAttempt = Date.now()
  void st.identify('stream')
}
