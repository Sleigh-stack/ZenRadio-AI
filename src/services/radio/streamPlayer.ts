/* ============================================================
   ZENRADIO-AI · STREAM TRANSPORT
   Live-radio playback on a hidden <audio> element — independent of
   the generative engine's Web Audio graph.

   Live mounts are not a CDN: Icecast servers drop listeners, stations
   restart, mobile networks blip. So the transport keeps an explicit
   *intent* (playing / paused / idle). An unexpected silence while we
   intend to play — a mystery pause, an `ended`, a stall with a frozen
   playhead, a network `error` — is treated as a dropped signal and
   re-established with a bounded backoff, exactly like hardware radios.
   A user pause is never fought.

   Escalation per URL: one quick retry, then the station's alternative
   URL, then (for m3u8) a lazily-loaded hls.js, then an honest error
   the UI can surface. One dead station never takes the app down.
   ============================================================ */

export type StreamStatus = 'idle' | 'connecting' | 'playing' | 'paused' | 'error'

export interface StreamState {
  status: StreamStatus
  /** Human-facing error summary (already graceful). */
  error: string | null
  /** Whether HLS is being used for the current stream. */
  usingHls: boolean
  /** The signal dropped and we are quietly re-establishing it. */
  recovering: boolean
}

type Listener = (state: StreamState) => void

/** What the listener asked for — element events are judged against it. */
type Intent = 'idle' | 'playing' | 'paused'

interface HlsLike {
  destroy(): void
  on(event: string, cb: (...args: unknown[]) => void): void
  attachMedia(el: HTMLMediaElement): void
  loadSource(url: string): void
  startLoad(): void
  recoverMediaError(): void
}

interface HlsCtor {
  isSupported(): boolean
  new (config?: Record<string, unknown>): HlsLike
  Events: { ERROR: string; MANIFEST_PARSED: string }
}

const PLAY_TIMEOUT_MS = 13_000
const STALL_GRACE_MS = 9_000
/** Backoff between reconnect attempts — short first, patient later. */
const RECOVER_DELAYS = [1_500, 4_000, 9_000]

export class StreamPlayer {
  private el: HTMLAudioElement | null = null
  private hls: HlsLike | null = null
  private listeners = new Set<Listener>()
  private state: StreamState = { status: 'idle', error: null, usingHls: false, recovering: false }
  private currentUrl = ''
  private candidates: string[] = []
  private intent: Intent = 'idle'
  private stallTimer: number | null = null
  private stallCt = 0
  private recoverTimer: number | null = null
  private recoverAttempts = 0
  private volume = 0.8
  private muted = false
  private playToken = 0

  /* ————— Element lifecycle ————— */

  private ensureEl(): HTMLAudioElement {
    if (this.el) return this.el
    const el = document.createElement('audio')
    el.preload = 'none'
    el.crossOrigin = null
    el.setAttribute('playsinline', 'true')
    el.style.display = 'none'
    document.body.appendChild(el)

    el.addEventListener('playing', () => {
      this.clearStallTimer()
      this.recoverAttempts = 0
      this.set({ status: 'playing', error: null, recovering: false })
    })

    el.addEventListener('pause', () => {
      if (this.intent !== 'playing') {
        if (this.state.status === 'playing' || this.state.status === 'connecting') {
          this.set({ status: 'paused', error: null, recovering: false })
        }
        return
      }
      // A pause we never asked for (dropped live mount, browser hiccup,
      // an `ended` that comes with its own pause). Do not trust it blindly —
      // brief grace, then re-establish the signal.
      this.scheduleRecoverSoon()
    })

    el.addEventListener('waiting', () => this.armStallTimer())
    el.addEventListener('stalled', () => this.armStallTimer())

    el.addEventListener('error', () => {
      void this.onElementError()
    })

    el.addEventListener('ended', () => {
      if (this.intent === 'playing') {
        // Live radio has no "end" — the mount closed. Reconnect.
        this.scheduleRecoverSoon(250)
        return
      }
      this.set({ status: 'paused', error: null, recovering: false })
    })

    this.el = el
    this.applyOutput()
    return el
  }

  private applyOutput(): void {
    if (!this.el) return
    this.el.volume = Math.min(1, Math.max(0, this.volume))
    this.el.muted = this.muted
  }

  /* ————— Status broadcasting ————— */

  private set(patch: Partial<StreamState>): void {
    this.state = { ...this.state, ...patch }
    for (const l of this.listeners) l(this.state)
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn)
    fn(this.state)
    return () => this.listeners.delete(fn)
  }

  get status(): StreamStatus {
    return this.state.status
  }

  get isPlaying(): boolean {
    return this.state.status === 'playing'
  }

  get isRecovering(): boolean {
    return this.state.recovering
  }

  get liveElapsed(): number {
    return this.el && isFinite(this.el.currentTime) ? this.el.currentTime : 0
  }

  /** The underlying audio element — exposed for the recognition capture tap. */
  get element(): HTMLAudioElement | null {
    return this.el ? this.ensureEl() : null
  }

  /* ————— Volume / output ————— */

  setVolume(v: number): void {
    this.volume = v
    this.applyOutput()
  }

  setMuted(m: boolean): void {
    this.muted = m
    this.applyOutput()
  }

  /* ————— Playback ————— */

  /**
   * Start a station. `urls` is the candidate list, best first. Resolves once
   * audio is genuinely flowing; rejects only when every candidate failed.
   */
  async play(urls: string[]): Promise<void> {
    this.intent = 'playing'
    this.recoverAttempts = 0
    this.cancelRecover()
    this.candidates = urls.filter(Boolean)
    if (this.candidates.length === 0) {
      this.set({ status: 'error', error: 'This station has no stream to play.', recovering: false })
      throw new Error('no stream url')
    }
    await this.attemptAll(this.candidates, false)
  }

  /** Try every candidate; on total failure publish an honest error (unless quiet). */
  private async attemptAll(urls: string[], quiet: boolean): Promise<void> {
    const el = this.ensureEl()
    const token = ++this.playToken

    const attempt = async (url: string, retry: boolean): Promise<void> => {
      if (token !== this.playToken) return
      this.set({ status: 'connecting', error: null, usingHls: false })
      const useHls = /\.m3u8(\?|$)/i.test(url)
      try {
        await this.loadAndPlay(el, url, useHls)
        if (token !== this.playToken) return
        this.currentUrl = url
        this.set({ status: 'playing', error: null })
      } catch (err) {
        if (token !== this.playToken) return
        if (retry) {
          // One quick retry of the same URL (a huge win for flaky mounts)
          await new Promise((r) => setTimeout(r, 900))
          if (token !== this.playToken) return
          return attempt(url, false)
        }
        throw err instanceof Error ? err : new Error('stream failed')
      }
    }

    for (let i = 0; i < urls.length; i++) {
      try {
        await attempt(urls[i], true)
        return
      } catch {
        continue
      }
    }

    if (!quiet) this.set({ status: 'error', error: 'This station is not responding right now.', recovering: false })
    throw new Error('stream unavailable')
  }

  /** Wait for `playing`, rejecting on error or timeout — single, tidy path. */
  private awaitPlaying(el: HTMLAudioElement): Promise<void> {
    return new Promise((resolve, reject) => {
      let settled = false
      const done = (fn: () => void) => {
        if (settled) return
        settled = true
        window.clearTimeout(timer)
        el.removeEventListener('playing', onPlaying)
        el.removeEventListener('error', onError)
        fn()
      }
      const onPlaying = () => done(resolve)
      const onError = () => done(() => reject(new Error(el.error ? errText(el.error.code) : 'playback error')))
      const timer = window.setTimeout(() => {
        // Buffered enough and unpaused counts as success even if the event lagged
        if (el.readyState >= 3 && !el.paused) done(resolve)
        else done(() => reject(new Error('timed out waiting for audio')))
      }, PLAY_TIMEOUT_MS)
      el.addEventListener('playing', onPlaying)
      el.addEventListener('error', onError)
    })
  }

  private async loadAndPlay(el: HTMLAudioElement, url: string, useHls: boolean): Promise<void> {
    this.clearStallTimer()
    this.destroyHls()

    // Native path (mp3/aac progressive, or HLS where the browser supports it)
    if (!useHls || el.canPlayType('application/vnd.apple.mpegurl')) {
      el.src = url
      this.set({ usingHls: false })
      const waiting = this.awaitPlaying(el)
      await el.play().catch(() => undefined)
      await waiting
      return
    }

    // HLS in browsers without native support — load hls.js only when needed
    const mod = (await import('hls.js')) as unknown as { default: HlsCtor }
    const Hls = mod.default
    if (!Hls || !Hls.isSupported()) {
      el.src = url
      const waiting = this.awaitPlaying(el)
      await el.play().catch(() => undefined)
      await waiting
      return
    }

    await new Promise<void>((resolve, reject) => {
      const hls = new Hls({ enableWorker: true, lowLatencyMode: false, manifestLoadingMaxRetry: 2 })
      this.hls = hls
      this.set({ usingHls: true })
      let settled = false
      const finish = (fn: () => void) => {
        if (settled) return
        settled = true
        window.clearTimeout(timer)
        fn()
      }
      const fail = (reason: string) => finish(() => {
        this.destroyHls()
        reject(new Error(reason))
      })
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        el.play().catch(() => undefined)
      })
      hls.on(Hls.Events.ERROR, (...args: unknown[]) => {
        const data = args[1] as { fatal?: boolean; type?: string } | undefined
        if (!data?.fatal) return
        if (data.type === 'mediaError') {
          hls.recoverMediaError()
          return
        }
        // Fatal network/manifest trouble — let the last-gasp retry retry it.
        try {
          hls.startLoad()
        } catch {
          fail('HLS stream error')
        }
      })
      const timer = window.setTimeout(() => fail('HLS manifest timeout'), PLAY_TIMEOUT_MS)
      el.addEventListener('playing', () => finish(resolve), { once: true })
      hls.attachMedia(el)
      hls.loadSource(url)
      hls.startLoad()
    })
  }

  /* ————— Signal recovery ————— */

  /**
   * A live signal dropped. Re-attach the stream after a short, growing pause,
   * silently (no error status) so the dial does not hop to another station
   * while a reuniting is still plausible.
   */
  private scheduleRecoverSoon(delay?: number): void {
    if (this.intent !== 'playing') return
    if (this.state.recovering) return
    this.set({ recovering: true, error: null })
    const wait = delay ?? 1_200
    this.cancelRecover()
    this.recoverTimer = window.setTimeout(() => {
      this.recoverTimer = null
      void this.recover()
    }, wait)
  }

  private async recover(): Promise<void> {
    if (this.intent !== 'playing') return
    if (!this.candidates.length) return
    // If the signal came back by itself, stand down.
    if (this.el && !this.el.paused && this.el.readyState >= 3) {
      this.recoverAttempts = 0
      this.set({ status: 'playing', error: null, recovering: false })
      return
    }
    if (this.recoverAttempts >= RECOVER_DELAYS.length) {
      this.set({
        status: 'error',
        error: 'The signal dropped — this station may be offline.',
        recovering: false,
      })
      return
    }
    const delay = RECOVER_DELAYS[this.recoverAttempts]
    this.recoverAttempts += 1
    this.set({ recovering: true, error: null })
    await new Promise<void>((resolve) => {
      this.recoverTimer = window.setTimeout(resolve, delay)
    })
    this.recoverTimer = null
    if (this.intent !== 'playing') return
    try {
      await this.attemptAll(this.candidates, true)
    } catch {
      // Still down — wait longer, then try once more; recover() gives up
      // honestly (and the store hops stations) once the attempts run out.
      void this.recover()
    }
  }

  private cancelRecover(): void {
    if (this.recoverTimer !== null) {
      window.clearTimeout(this.recoverTimer)
      this.recoverTimer = null
    }
  }

  private async onElementError(): Promise<void> {
    if (!this.el || this.intent !== 'playing') return
    const code = this.el.error?.code ?? 0
    // 1 ABORTED (we changed src ourselves) — ignore
    if (code === 1) return
    if (this.state.status === 'connecting') return // the play() loop owns this failure
    if (code === 2 || code === 3) {
      // Network / decode blip mid-broadcast — give the mount another chance.
      this.scheduleRecoverSoon()
      return
    }
    this.set({ status: 'error', error: errText(code), recovering: false })
  }

  private armStallTimer(): void {
    if (this.intent !== 'playing' || this.state.status !== 'playing') return
    this.clearStallTimer()
    this.stallCt = this.el ? this.el.currentTime : 0
    this.stallTimer = window.setTimeout(() => {
      this.stallTimer = null
      if (this.intent !== 'playing' || this.state.status !== 'playing') return
      if (!this.el || this.el.readyState >= 3) return
      // Only a genuinely frozen playhead counts — a slow rebuffer can still
      // be delivering audio, and re-attaching would cut it off.
      if (this.el.currentTime - this.stallCt > 0.5) return
      this.scheduleRecoverSoon(0)
    }, STALL_GRACE_MS)
  }

  private clearStallTimer(): void {
    if (this.stallTimer !== null) {
      window.clearTimeout(this.stallTimer)
      this.stallTimer = null
    }
  }

  pause(): void {
    this.intent = 'paused'
    this.playToken++ // cancel in-flight attempts
    this.clearStallTimer()
    this.cancelRecover()
    this.recoverAttempts = 0
    if (this.el && !this.el.paused) this.el.pause()
    this.set({ status: 'paused', error: null, recovering: false })
  }

  async resume(): Promise<void> {
    if (!this.currentUrl || !this.el) throw new Error('nothing to resume')
    await this.play(this.candidates)
  }

  stop(): void {
    this.intent = 'idle'
    this.playToken++
    this.clearStallTimer()
    this.cancelRecover()
    this.recoverAttempts = 0
    this.destroyHls()
    if (this.el) {
      this.el.pause()
      this.el.removeAttribute('src')
      this.el.load()
    }
    this.currentUrl = ''
    this.candidates = []
    this.set({ status: 'idle', error: null, usingHls: false, recovering: false })
  }

  private destroyHls(): void {
    if (this.hls) {
      try {
        this.hls.destroy()
      } catch {
        /* ignore */
      }
      this.hls = null
    }
  }
}

function errText(code: number): string {
  switch (code) {
    case 2:
      return 'Network trouble reaching this station.'
    case 3:
      return 'This stream could not be decoded.'
    case 4:
      return 'This station\u2019s stream is unavailable (it may be offline).'
    default:
      return 'This station is not responding right now.'
  }
}

export const streamPlayer = new StreamPlayer()
