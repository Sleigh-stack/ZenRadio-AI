import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { engine } from '../audio/engine'
import { getTrack, STATIONS } from '../data/catalog'
import { stationSequence } from '../services/ai'
import type { Track } from '../lib/types'
import type { ArtworkMatch, RadioStation } from '../services/providers/types'
import { fetchNowPlaying } from '../services/providers/nowPlaying'
import { artworkProvider } from '../services/providers/artwork'
import { streamPlayer } from '../services/radio/streamPlayer'
import { maybeAutoIdentify } from './recognition'

/* ============================================================
   ZENRADIO-AI · PLAYER STATE v2
   One transport surface for two worlds:
     · the generative Engine (Web Audio, finite tracks)
     · live global radio (stream transport, infinite broadcasts)

   Playhead progress is deliberately NOT in React state — it is
   polled via rAF by the usePlayerClock hook for performance.
   ============================================================ */

export type PlayContextType =
  | 'album' | 'station' | 'ai' | 'search' | 'artist' | 'mood' | 'library'
  | 'radio' | 'country' | 'genre' | 'language' | 'region' | 'trending' | 'nearby'

export interface PlayContext {
  type: PlayContextType
  id: string
  title: string
  palette?: import('../lib/types').Palette
}

/** One queue slot: an Engine composition or a live station. */
export type QueueItem =
  | { kind: 'engine'; trackId: string }
  | { kind: 'station'; station: RadioStation }

export interface NowPlaying {
  stationId: string
  artist?: string
  title: string
  raw: string
}

interface PlayerState {
  queue: QueueItem[]
  index: number
  playing: boolean
  loading: boolean
  ready: boolean
  volume: number
  muted: boolean
  context: PlayContext | null
  shuffle: boolean
  repeat: 'off' | 'all' | 'one'
  error: string | null
  /** Live track metadata for the current station (real or absent). */
  nowPlaying: NowPlaying | null
  /** Resolved real artwork for `nowPlaying`, when identified. */
  nowPlayingArtwork: ArtworkMatch | null

  /* Legacy engine API — unchanged signatures, used across the app. */
  playTrack: (id: string, queue: string[], context: PlayContext, startAt?: number) => Promise<void>
  toggle: () => Promise<void>
  next: () => Promise<void>
  prev: () => Promise<void>
  seek: (sec: number) => void
  setVolume: (v: number) => void
  toggleMute: () => void
  setQueue: (ids: string[]) => void
  enqueue: (ids: string[]) => void
  jumpTo: (i: number) => Promise<void>
  toggleShuffle: () => void
  cycleRepeat: () => void
  syncEngineStatus: (playing: boolean, error: string | null) => void

  /* Global radio API. */
  playStations: (stations: RadioStation[], startIndex: number, context: PlayContext) => Promise<void>
  playStation: (station: RadioStation, context: PlayContext) => Promise<void>
  /** Replace the tail of the queue with a fresh station list (radio dial). */
  setRadioQueue: (stations: RadioStation[], context: PlayContext) => void
  setNowPlaying: (np: NowPlaying | null, artwork?: ArtworkMatch | null) => void
  setNowPlayingArtwork: (art: ArtworkMatch | null) => void
}

function shuffled<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function itemTrackId(item: QueueItem | undefined): string | null {
  return item && item.kind === 'engine' ? item.trackId : null
}

export function itemStation(item: QueueItem | undefined): RadioStation | null {
  return item && item.kind === 'station' ? item.station : null
}

/**
 * Persisted queues are re-validated on hydration: an older build stored a
 * plain string array, and stations can be dropped from the directory. Any
 * slot that no longer makes sense is discarded rather than trusted.
 */
function sanitizeQueue(raw: unknown): QueueItem[] {
  if (!Array.isArray(raw)) return []
  const out: QueueItem[] = []
  for (const entry of raw) {
    if (typeof entry === 'string') {
      if (getTrack(entry)) out.push({ kind: 'engine', trackId: entry })
      continue
    }
    if (!entry || typeof entry !== 'object') continue
    const item = entry as Partial<QueueItem> & { trackId?: unknown; station?: unknown }
    if (item.kind === 'engine') {
      if (typeof item.trackId === 'string' && getTrack(item.trackId)) {
        out.push({ kind: 'engine', trackId: item.trackId })
      }
      continue
    }
    if (item.kind === 'station') {
      const st = item.station as RadioStation | undefined
      if (st && typeof st.id === 'string' && typeof st.url === 'string' && st.url) {
        out.push({ kind: 'station', station: st })
      }
    }
  }
  return out
}

/** Stream candidates for a station, best first. */
function stationUrls(s: RadioStation): string[] {
  return s.altUrl && s.altUrl !== s.url ? [s.url, s.altUrl] : [s.url]
}

/** Consecutive dead-station hops are capped so the dial never churns forever. */
let streamFailures = 0

export const usePlayer = create<PlayerState>()(
  persist(
    (set, get) => {
      /** Load one queue slot (engine track or live station). */
      const loadItem = async (item: QueueItem): Promise<void> => {
        if (item.kind === 'engine') {
          streamPlayer.stop()
          const t = getTrack(item.trackId)
          if (!t) throw new Error('track unavailable')
          await engine.load(t, true)
          streamFailures = 0
          set({ playing: true, loading: false, ready: true, nowPlaying: null, nowPlayingArtwork: null })
          return
        }
        engine.stop()
        await streamPlayer.play(stationUrls(item.station))
        streamFailures = 0
        set({ playing: true, loading: false, ready: true, nowPlaying: null, nowPlayingArtwork: null })
        // Ask for live track metadata right away (cached; cheap)
        void pollNowPlaying()
      }

      return {
        queue: [],
        index: -1,
        playing: false,
        loading: false,
        ready: false,
        volume: 0.8,
        muted: false,
        context: null,
        shuffle: false,
        repeat: 'off',
        error: null,
        nowPlaying: null,
        nowPlayingArtwork: null,

        playTrack: async (id, queue, context, startAt = 0) => {
          const t = getTrack(id)
          if (!t) {
            set({ error: 'That track is not available right now.' })
            return
          }
          const ordered: QueueItem[] = queue.map((tid) => ({ kind: 'engine', trackId: tid }))
          const at = Math.max(0, queue.indexOf(id))
          set({ queue: ordered, index: at, context, error: null, loading: true })
          try {
            await loadItem(ordered[at])
            if (startAt > 0) void engine.seek(startAt)
          } catch {
            set({
              loading: false,
              playing: false,
              error: 'Playback could not start — audio may be blocked. Tap play once to allow sound.',
            })
          }
        },

        playStations: async (stations, startIndex, context) => {
          const list = stations.filter(Boolean)
          if (list.length === 0) return
          const at = Math.min(Math.max(0, startIndex), list.length - 1)
          const ordered: QueueItem[] = list.map((s) => ({ kind: 'station', station: s }))
          set({ queue: ordered, index: at, context, error: null, loading: true })
          try {
            await loadItem(ordered[at])
          } catch {
            set({ loading: false, playing: false, error: 'This station is not responding right now.' })
          }
        },

        playStation: async (station, context) => {
          await get().playStations([station], 0, context)
        },

        setRadioQueue: (stations, context) => {
          const items: QueueItem[] = stations.map((s) => ({ kind: 'station', station: s }))
          set((s) => {
            const current = s.queue[s.index]
            if (current && current.kind === 'station') {
              return { queue: [current, ...items], index: 0, context }
            }
            return { queue: items, index: s.index, context }
          })
        },

        setNowPlaying: (np, artwork = null) => set({ nowPlaying: np, nowPlayingArtwork: artwork }),
        setNowPlayingArtwork: (art) => set({ nowPlayingArtwork: art }),

        toggle: async () => {
          const s = get()
          const item = s.queue[s.index]
          if (s.index < 0 || !item) {
            // Nothing chosen yet — begin the signature engine station
            const st = STATIONS[0]
            const seq = stationSequence(st.matchTags, Date.now() % 100000)
            await s.playTrack(seq[0], seq, { type: 'station', id: st.id, title: st.name, palette: st.palette })
            return
          }

          if (item.kind === 'engine') {
            // After a page reload the queue hydrates but the engine is empty —
            // (re)load instead of no-oping.
            if (!engine.currentTrack) {
              try {
                set({ loading: true })
                await engine.load(getTrack(item.trackId)!, true)
                set({ playing: true, loading: false, ready: true })
              } catch {
                set({ loading: false, playing: false, error: 'Playback could not start — audio may be blocked.' })
              }
              return
            }
            await engine.toggle()
            set({ playing: engine.isPlaying })
            return
          }

          // Live station
          if (streamPlayer.isPlaying) {
            streamPlayer.pause()
            set({ playing: false })
          } else {
            try {
              set({ loading: true })
              await streamPlayer.resume()
              set({ playing: true, loading: false, error: null })
            } catch {
              try {
                await streamPlayer.play(stationUrls(item.station))
                set({ playing: true, loading: false, error: null })
              } catch {
                set({ loading: false, playing: false, error: 'This station is not responding right now.' })
              }
            }
          }
        },

        next: async () => {
          const s = get()
          if (s.index < 0 || s.queue.length === 0) return
          let i = s.index + 1
          if (i >= s.queue.length) {
            if (s.repeat === 'all') i = 0
            else {
              if (s.queue[s.index]?.kind === 'station') streamPlayer.stop()
              else engine.stop()
              set({ playing: false, nowPlaying: null, nowPlayingArtwork: null })
              return
            }
          }
          await get().jumpTo(i)
        },

        prev: async () => {
          const s = get()
          if (s.index < 0 || s.queue.length === 0) return
          const item = s.queue[s.index]
          if (item?.kind === 'engine' && engine.getPlayhead() > 4) {
            engine.seek(0)
            return
          }
          const i = s.index === 0 ? (s.repeat === 'all' ? s.queue.length - 1 : 0) : s.index - 1
          await get().jumpTo(i)
        },

        seek: (sec) => {
          const item = get().queue[get().index]
          if (item?.kind === 'engine') engine.seek(sec)
          // Live streams are not seekable — the UI disables this affordance.
        },

        setVolume: (v) => {
          const vol = Math.min(1, Math.max(0, v))
          set({ volume: vol, muted: vol === 0 ? true : false })
          engine.setVolume(get().muted ? 0 : vol)
          streamPlayer.setVolume(vol)
          streamPlayer.setMuted(get().muted)
        },

        toggleMute: () => {
          const m = !get().muted
          set({ muted: m })
          engine.setVolume(m ? 0 : get().volume)
          streamPlayer.setMuted(m)
        },

        setQueue: (ids) => set({ queue: ids.map((trackId) => ({ kind: 'engine' as const, trackId })), index: -1 }),

        enqueue: (ids) =>
          set((s) => ({ queue: [...s.queue, ...ids.map((trackId) => ({ kind: 'engine' as const, trackId }))] })),

        jumpTo: async (i) => {
          const s = get()
          if (i < 0 || i >= s.queue.length) return
          const item = s.queue[i]
          set({ index: i, error: null, loading: true })
          try {
            await loadItem(item)
          } catch {
            streamFailures++
            set({ loading: false, error: 'Playback hiccup — trying the next signal.' })
            if (streamFailures < 3 && i + 1 < get().queue.length) {
              window.setTimeout(() => {
                const s3 = get()
                if (s3.index === i && !s3.playing) void s3.jumpTo(i + 1)
              }, 700)
            } else if (streamFailures >= 3) {
              set({ error: 'Several stations are quiet right now — the dial will rest here.', loading: false })
            }
          }
        },

        toggleShuffle: () =>
          set((s) => {
            const shuffle = !s.shuffle
            if (s.index < 0 || s.queue.length === 0) return { shuffle }
            const current = s.queue[s.index]
            const rest = s.queue.filter((_, i) => i !== s.index)
            const newQueue = shuffle ? [current, ...shuffled(rest)] : [current, ...rest]
            return { shuffle, queue: newQueue, index: 0 }
          }),

        cycleRepeat: () =>
          set((s) => ({ repeat: s.repeat === 'off' ? 'all' : s.repeat === 'all' ? 'one' : 'off' })),

        syncEngineStatus: (playing, error) => set({ playing, error: error ?? null }),
      }
    },
    {
      name: 'zenradio.player.v2',
      version: 2,
      partialize: (s) => ({
        volume: s.volume,
        muted: s.muted,
        shuffle: s.shuffle,
        repeat: s.repeat,
        queue: s.queue,
        index: s.index,
        context: s.context,
      }),
      migrate: (persisted) => persisted as PlayerState,
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<PlayerState>
        const queue = sanitizeQueue(p.queue)
        const index = queue.length === 0 ? -1 : Math.min(Math.max(0, p.index ?? 0), queue.length - 1)
        return {
          ...current,
          volume: typeof p.volume === 'number' ? Math.min(1, Math.max(0, p.volume)) : current.volume,
          muted: typeof p.muted === 'boolean' ? p.muted : current.muted,
          shuffle: typeof p.shuffle === 'boolean' ? p.shuffle : current.shuffle,
          repeat: p.repeat === 'all' || p.repeat === 'one' || p.repeat === 'off' ? p.repeat : current.repeat,
          queue,
          index,
          context: (p.context as PlayContext | null) ?? null,
        }
      },
    },
  ),
)

/** Engine track currently loaded (or next in queue when nothing loaded). */
export function currentTrack(): Track | null {
  const { queue, index } = usePlayer.getState()
  const id = itemTrackId(queue[index])
  return id ? (getTrack(id) ?? null) : null
}

/** Current queue slot (engine or station). */
export function currentItem(): QueueItem | undefined {
  const { queue, index } = usePlayer.getState()
  return queue[index]
}

/* ————— Now-playing polling ————— */

let npTimer: number | null = null
let npBusy = false

async function pollNowPlaying(): Promise<void> {
  if (npBusy) return
  const st = usePlayer.getState()
  const station = itemStation(st.queue[st.index])
  if (!station || !st.playing) return
  npBusy = true
  try {
    const info = await fetchNowPlaying(station)
    const after = usePlayer.getState()
    const stillStation = itemStation(after.queue[after.index])
    if (!stillStation || stillStation.id !== station.id) return
    if (!info) {
      if (after.nowPlaying) after.setNowPlaying(null, null)
      // Station publishes no metadata — offer the recognizer (opt-in, rate-limited).
      maybeAutoIdentify(false, after.playing)
      return
    }
    if (after.nowPlaying?.raw === info.raw) return
    after.setNowPlaying({ stationId: station.id, ...info }, null)
    // Resolve the real cover art for the identified track
    const res = await artworkProvider.resolve({ artist: info.artist ?? '', title: info.title })
    const latest = usePlayer.getState()
    if (latest.nowPlaying?.raw === info.raw) {
      latest.setNowPlayingArtwork(res.status === 'match' ? res.match : null)
    }
  } finally {
    npBusy = false
  }
}

function startNowPlayingClock(): () => void {
  if (npTimer !== null) window.clearInterval(npTimer)
  void pollNowPlaying()
  npTimer = window.setInterval(() => void pollNowPlaying(), 30_000)
  return () => {
    if (npTimer !== null) window.clearInterval(npTimer)
    npTimer = null
  }
}

/* ————— Media Session (lock screen / hardware keys) ————— */

function setupMediaSession(): void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return
  const ms = navigator.mediaSession
  const sync = () => {
    const s = usePlayer.getState()
    const item = s.queue[s.index]
    if (!item) return
    try {
      if (item.kind === 'station') {
        const art = s.nowPlayingArtwork?.url ?? item.station.favicon
        ms.metadata = new MediaMetadata({
          title: s.nowPlaying?.title ?? item.station.name,
          artist: s.nowPlaying?.artist ?? item.station.country ?? 'Live radio',
          album: s.nowPlaying ? item.station.name : 'ZenRadio-AI · Live',
          artwork: art ? [{ src: art }] : [],
        })
      } else {
        const t = getTrack(item.trackId)
        if (t) ms.metadata = new MediaMetadata({ title: t.title, album: 'ZenRadio-AI · Engine' })
      }
    } catch {
      /* MediaMetadata may be unavailable */
    }
  }
  ms.setActionHandler('play', () => void usePlayer.getState().toggle())
  ms.setActionHandler('pause', () => void usePlayer.getState().toggle())
  ms.setActionHandler('nexttrack', () => void usePlayer.getState().next())
  ms.setActionHandler('previoustrack', () => void usePlayer.getState().prev())
  usePlayer.subscribe(sync)
  sync()
}

/* ————— Engine / stream ↔ store binding ————— */

export function bindEngineToStore(): () => void {
  engine.subscribe((status) => {
    const s = usePlayer.getState()
    const item = s.queue[s.index]
    if (item?.kind !== 'engine') return
    if (s.playing !== status.playing) s.syncEngineStatus(status.playing, status.error)
    if (status.error && status.error !== s.error) s.syncEngineStatus(status.playing, status.error)
  })

  const unsubStream = streamPlayer.subscribe((state) => {
    const s = usePlayer.getState()
    const item = s.queue[s.index]
    if (item?.kind !== 'station') return
    const playing = state.status === 'playing'
    const loading = state.status === 'connecting'
    const error = state.status === 'error' ? state.error : null
    if (s.playing !== playing || s.loading !== loading || s.error !== error) {
      usePlayer.setState({ playing, loading, error })
    }
    if (state.status === 'error') {
      // A dead station should not stall the dial: hop forward, strictly bounded.
      window.setTimeout(() => {
        const latest = usePlayer.getState()
        const cur = latest.queue[latest.index]
        const failedIndex = latest.index
        if (cur?.kind === 'station' && latest.error && !latest.playing && !latest.loading) {
          streamFailures++
          if (streamFailures < 3 && failedIndex + 1 < latest.queue.length) {
            if (latest.index === failedIndex) void latest.jumpTo(failedIndex + 1)
          } else if (streamFailures >= 3) {
            usePlayer.setState({ error: 'Several stations are quiet right now — the dial will rest here.' })
          }
        }
      }, 1200)
    }
  })

  // Auto-advance when an Engine track reaches its end
  const timer = window.setInterval(() => {
    const s = usePlayer.getState()
    if (!s.playing || s.queue.length === 0 || s.index < 0) return
    if (s.queue[s.index]?.kind !== 'engine') return
    const dur = engine.getDuration()
    if (dur <= 0) return
    const head = engine.getPlayhead()
    if (head >= dur - 0.35) {
      if (s.repeat === 'one') {
        void engine.seek(0)
      } else {
        void s.next()
      }
    }
  }, 500)

  const stopNp = startNowPlayingClock()
  setupMediaSession()

  return () => {
    unsubStream()
    window.clearInterval(timer)
    stopNp()
  }
}
