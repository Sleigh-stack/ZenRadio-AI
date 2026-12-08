/* ============================================================
   ZENRADIO-AI · RECOGNITION TYPES
   One domain shape for song identification. Providers (AudD,
   ACRCloud, Shazam-compatible) translate their own payloads
   into these types; callers never see raw API fields.
   ============================================================ */

export type RecognitionSource = 'stream' | 'mic'

export type RecognitionProviderId = 'audd' | 'acrcloud' | 'shazam'

/** A recognized song, in the same vocabulary the app already speaks. */
export interface RecognizedTrack {
  title: string
  artist: string
  /** Provider-reported album when present (informational only). */
  album?: string
  /** Provider-reported cover, only used as a fallback hint. */
  artworkUrl?: string
  year?: number
  score: number
  source: RecognitionProviderId
}

/**
 * What each provider returns. `none` and `error` must never be
 * conflated: no-match is an honest fact, error is an outage.
 */
export type RecognitionResult =
  | { status: 'match'; track: RecognizedTrack }
  | { status: 'none' }
  | { status: 'error'; message: string }

export interface RecognitionAttempt {
  /** PCM/WAV payload handed to every provider. */
  wav: Blob
  source: RecognitionSource
  /** Wall-clock duration of the captured snippet. */
  durationSec: number
}

export interface RecognitionProvider {
  id: RecognitionProviderId
  label: string
  /** True when the required env keys are present. */
  isConfigured: () => boolean
  recognize(attempt: RecognitionAttempt, signal: AbortSignal): Promise<RecognitionResult>
}
