/* ============================================================
   ZENRADIO-AI · AUDIO CAPTURE
   Grabs a WAV snippet for recognition from either:
     · the live radio `<audio>` element (via a zero-gain side-
       branch of a WebAudio graph — playback is untouched), or
     · the room microphone (getUserMedia, granted on demand,
       released immediately after each attempt).

   The output is always 16 kHz mono 16-bit WAV — what both
   AudD and ACRCloud accept for `audio` / `sample` uploads.

   Silence watchdog: a capture with no real signal (muted tab,
   CORS-tainted media reads, silent room) returns null so the
   caller can fall back or report honestly instead of burning
   an API call on zeros.
   ============================================================ */

export interface CaptureResult {
  wav: Blob
  durationSec: number
}

const SAMPLE_RATE = 16_000
export const DEFAULT_CAPTURE_SECONDS = 11

/* ————— WAV encoding (16 kHz mono, 16-bit PCM) ————— */

export function encodeWav(chunks: Float32Array[], sampleRate: number): Blob {
  const total = chunks.reduce((n, c) => n + c.length, 0)
  const buffer = new ArrayBuffer(44 + total * 2)
  const view = new DataView(buffer)

  const writeStr = (off: number, s: string): void => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i))
  }

  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + total * 2, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true) // byte rate
  view.setUint16(32, 2, true) // block align
  view.setUint16(34, 16, true) // bits
  writeStr(36, 'data')
  view.setUint32(40, total * 2, true)

  let off = 44
  for (const chunk of chunks) {
    for (let i = 0; i < chunk.length; i++) {
      const s = Math.max(-1, Math.min(1, chunk[i]))
      view.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true)
      off += 2
    }
  }
  return new Blob([buffer], { type: 'audio/wav' })
}

/* ————— Capture core —————
   Decimates a live AudioNode output into a rolling 16 kHz mono
   buffer and encodes it to WAV once `seconds` are accumulated. */

interface LiveTap {
  promise: Promise<CaptureResult | null>
  cancel: () => CaptureResult | null
}

function tapLive(
  ctx: AudioContext,
  source: AudioNode,
  seconds: number,
  ping: (progress: number) => void,
): LiveTap {
  const proc = ctx.createScriptProcessor(4096, 1, 1)
  const sink = ctx.createGain()
  sink.gain.value = 0 // recognition side-branch must never reach the speakers

  const chunks: Float32Array[] = []
  let held = 0
  let audible = false
  let finished = false
  let rejectCapture: ((reason?: unknown) => void) | null = null

  const factor = Math.max(1, Math.round(ctx.sampleRate / SAMPLE_RATE))

  proc.onaudioprocess = (e: AudioProcessingEvent): void => {
    if (finished) return
    const input = e.inputBuffer.getChannelData(0)
    const out = new Float32Array(Math.ceil(input.length / factor))
    for (let i = 0, j = 0; i < input.length; i += factor, j++) out[j] = input[i]

    let rms = 0
    for (let i = 0; i < out.length; i++) rms += out[i] * out[i]
    if (rms / out.length > 1e-5) audible = true

    chunks.push(out)
    held += out.length / SAMPLE_RATE
    ping(Math.min(1, held / seconds))

    if (held >= seconds) {
      finished = true
      proc.onaudioprocess = null
      rejectCapture = null
    }
  }

  // ScriptProcessor needs the output connected to stay alive across browsers
  source.connect(proc)
  proc.connect(sink)
  sink.connect(ctx.destination)

  const promise = new Promise<CaptureResult | null>((resolve) => {
    const started = Date.now()
    const tick = window.setInterval(() => {
      ping(Math.min(1, Math.min(held, seconds) / seconds))
      if (finished || held >= seconds) {
        window.clearInterval(tick)
        resolve(finish())
        return
      }
      if (Date.now() - started > (seconds + 3) * 1000) {
        window.clearInterval(tick)
        rejectCapture?.('capture timed out')
        resolve(finish())
      }
    }, 200)
  })

  function finish(): CaptureResult | null {
    if (!audible) return null // silence — nothing recognizable
    if (held < seconds * 0.5) return null // too little signal to be fair
    return { wav: encodeWav(chunks, SAMPLE_RATE), durationSec: held }
  }

  return {
    promise,
    cancel: (): CaptureResult | null => {
      finished = true
      proc.onaudioprocess = null
      return finish()
    },
  }
}

function supported(): AudioContext | null {
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  return Ctor ? new Ctor() : null
}
/* ————— Source 1: the live radio stream —————

   MMM: a MediaElementSourceNode permanently reroutes its element
   through a context; closing that context afterwards can silence
   the stream in Chromium. So the stream tap owns ONE persistent
   AudioContext + source node, created lazily and reused forever. */

let streamCtx: AudioContext | null = null
let streamSrc: MediaElementAudioSourceNode | null = null

function ensureStreamGraph(el: HTMLAudioElement): { ctx: AudioContext; src: MediaElementAudioSourceNode } | null {
  if (!streamCtx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    streamCtx = new Ctor()
  }
  // One source node per element per context — reuse across attempts.
  if (!streamSrc || streamSrc.mediaElement !== el) {
    try {
      if (streamSrc) {
        try { streamSrc.disconnect() } catch { /* old node */ }
      }
      streamSrc = streamCtx.createMediaElementSource(el)
      // Permanent 1:1 passthrough keeps the user's audible path intact.
      const pass = streamCtx.createGain()
      pass.gain.value = 1
      streamSrc.connect(pass)
      pass.connect(streamCtx.destination)
    } catch {
      streamSrc = null
      return null
    }
  }
  if (streamCtx.state === 'suspended') void streamCtx.resume().catch(() => undefined)
  return { ctx: streamCtx, src: streamSrc }
}

/**
 * Tap a zero-gain side-branch off the radio's <audio> element.
 * Returns null when:
 *   · the element is muted or CORS-tainted (reads deliver zeros),
 *   · the browser refuses the tap, or
 *   · not enough audio was gathered.
 */
export async function captureFromStream(
  el: HTMLAudioElement | null,
  seconds = DEFAULT_CAPTURE_SECONDS,
  ping: (progress: number) => void = () => undefined,
): Promise<CaptureResult | null> {
  if (!el || !el.src) return null
  const graph = ensureStreamGraph(el)
  if (!graph) return null
  try {
    const tap = tapLive(graph.ctx, graph.src, seconds, ping)
    return await tap.promise
  } catch {
    return null
  }
}

/* ————— Source 2: the room microphone ————— */

export async function captureFromMic(
  seconds = DEFAULT_CAPTURE_SECONDS,
  ping: (progress: number) => void = () => undefined,
): Promise<CaptureResult | null> {
  if (!navigator.mediaDevices?.getUserMedia) return null
  let stream: MediaStream | null = null
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: false },
    })
    const ctx = supported()
    if (!ctx) return null
    try {
      const src = ctx.createMediaStreamSource(stream)
      const tap = tapLive(ctx, src, seconds, ping)
      return await tap.promise
    } finally {
      void ctx.close().catch(() => undefined)
    }
  } catch {
    return null // permission denied or no device
  } finally {
    stream?.getTracks().forEach((t) => t.stop()) // released after EVERY attempt
  }
}
