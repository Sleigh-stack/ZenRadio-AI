/* ============================================================
   ZENRADIO-AI · RECOGNITION PROVIDER · ACRCLOUD
   Identify API v1: POST multipart with access_key + HMAC-SHA1
   signature computed in-browser via WebCrypto (no secret exposed
   beyond the browser — acceptable for a local/personal app, the
   same trade-off as the rest of the env-key design).

   We upload the raw WAV (`data_type: audio`) — no client-side
   fingerprint SDK needed. Docs: docs.acrcloud.com
   ============================================================ */

import type { RecognitionAttempt, RecognitionProvider, RecognitionResult, RecognizedTrack } from '../types'

interface AcrConfig {
  host: string // e.g. identify-eu-west-1.acrcloud.com
  accessKey: string
  accessSecret: string
}

function config(): AcrConfig | null {
  const host = (import.meta.env?.VITE_ACRCLOUD_HOST as string | undefined)?.trim()
  const accessKey = (import.meta.env?.VITE_ACRCLOUD_KEY as string | undefined)?.trim()
  const accessSecret = (import.meta.env?.VITE_ACRCLOUD_SECRET as string | undefined)?.trim()
  if (!host || !accessKey || !accessSecret) return null
  return { host: host.replace(/^https?:\/\//, '').replace(/\/+$/, ''), accessKey, accessSecret }
}

async function b64HmacSha1(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message))
  let bin = ''
  for (const b of new Uint8Array(sig)) bin += String.fromCharCode(b)
  return btoa(bin)
}

interface AcrMusicEntry {
  title?: string
  artists?: { name?: string }[]
  album?: { name?: string }
  release_date?: string
  score?: number
  external_metadata?: {
    spotify?: { album?: { images?: { url: string }[] } }
    apple_music?: { artwork?: { url?: string } }
  }
}

interface AcrResponse {
  status?: { code?: number; msg?: string; version?: string }
  metadata?: { music?: AcrMusicEntry[] }
}

export const acrCloudProvider: RecognitionProvider = {
  id: 'acrcloud',
  label: 'ACRCloud',
  isConfigured: () => config() !== null,

  async recognize(attempt: RecognitionAttempt, signal: AbortSignal): Promise<RecognitionResult> {
    const cfg = config()
    if (!cfg) return { status: 'error', message: 'ACRCloud keys missing' }
    try {
      const timestamp = Math.floor(Date.now() / 1000).toString()
      const stringToSign = `POST\n/v1/identify\n${cfg.accessKey}\naudio\n1\n${timestamp}`
      const signature = await b64HmacSha1(cfg.accessSecret, stringToSign)

      const form = new FormData()
      form.set('access_key', cfg.accessKey)
      form.set('data_type', 'audio')
      form.set('signature_version', '1')
      form.set('signature', signature)
      form.set('timestamp', timestamp)
      form.set('sample', attempt.wav, 'snippet.wav')
      form.set('sample_bytes', String(attempt.wav.size))

      const res = await fetch(`https://${cfg.host}/v1/identify`, { method: 'POST', body: form, signal })
      if (!res.ok) return { status: 'error', message: `ACRCloud responded ${res.status}` }

      const data = (await res.json()) as AcrResponse
      // code 0 = Success. Non-zero covers No_result (1001) and errors alike
      // — we only accept an explicit music hit.
      const music = data.metadata?.music?.[0]
      const title = music?.title
      const artist = music?.artists?.map((a) => a.name).filter(Boolean).join(', ')
      if (!title || !artist) return { status: 'none' }

      const track: RecognizedTrack = {
        title,
        artist,
        album: music.album?.name,
        artworkUrl:
          music.external_metadata?.spotify?.album?.images?.[0]?.url ??
          music.external_metadata?.apple_music?.artwork?.url?.replace('{w}', '600').replace('{h}', '600'),
        score: Math.max(0.85, Math.min(1, (music.score ?? 95) / 100)),
        source: 'acrcloud',
      }
      const y = Number((music.release_date ?? '').slice(0, 4))
      if (Number.isFinite(y) && y > 1900) track.year = y
      return { status: 'match', track }
    } catch (err) {
      if (signal.aborted) return { status: 'none' }
      return { status: 'error', message: err instanceof Error ? err.message : 'ACRCloud unreachable' }
    }
  },
}
