/* ============================================================
   ZENRADIO-AI · RECOGNITION PROVIDER · AUDD.IO
   Official upload API: POST multipart `file` + `api_token`.
   No match is `status: "success"` with `result: null` — an
   honest negative, never an error. Docs: docs.audd.io
   ============================================================ */

import type { RecognitionAttempt, RecognitionProvider, RecognitionResult, RecognizedTrack } from '../types'

const ENDPOINT = 'https://api.audd.io/'

interface AuddResponse {
  status?: 'success' | 'error'
  error?: { error_code?: number; error_message?: string } | string
  result?: {
    artist?: string
    title?: string
    album?: string
    release_date?: string
    apple_music?: { artwork?: { url?: string } }
    spotify?: { album?: { images?: { url: string }[] } }
  } | null
}

function token(): string {
  return (import.meta.env?.VITE_AUDD_TOKEN as string | undefined) ?? ''
}

export const audDProvider: RecognitionProvider = {
  id: 'audd',
  label: 'AudD',
  isConfigured: () => token().length > 0,

  async recognize(attempt: RecognitionAttempt, signal: AbortSignal): Promise<RecognitionResult> {
    try {
      const form = new FormData()
      form.set('api_token', token())
      form.set('file', attempt.wav, 'snippet.wav')
      form.set('return', 'apple_music,spotify')

      const res = await fetch(ENDPOINT, { method: 'POST', body: form, signal })
      if (!res.ok) return { status: 'error', message: `AudD responded ${res.status}` }

      const data = (await res.json()) as AuddResponse
      if (data.status === 'error') {
        const code = typeof data.error === 'string' ? data.error : (data.error?.error_message ?? 'AudD error')
        return { status: 'error', message: code }
      }
      const r = data.result
      if (!r?.title || !r.artist) return { status: 'none' }

      const track: RecognizedTrack = {
        title: r.title,
        artist: r.artist,
        album: r.album,
        artworkUrl:
          r.apple_music?.artwork?.url?.replace('{w}', '600').replace('{h}', '600') ??
          r.spotify?.album?.images?.[0]?.url,
        score: 0.9,
        source: 'audd',
      }
      const y = Number((r.release_date ?? '').slice(0, 4))
      if (Number.isFinite(y) && y > 1900) track.year = y
      return { status: 'match', track }
    } catch (err) {
      if (signal.aborted) return { status: 'none' }
      return { status: 'error', message: err instanceof Error ? err.message : 'AudD unreachable' }
    }
  },
}
