import type { Track, TrackRecipe } from '../lib/types'

/* ============================================================
   ZENRADIO-AI · GENERATIVE AUDIO ENGINE
   Each track's "recipe" is performed live by the Web Audio API.
   - Master bus: compressor → analyser → destination
   - Bar-based clock (lookahead scheduler) with swing
   - Deterministic per-bar arrangement from the recipe seed
   - Voices: pads, keys, plucks, bass, sub, drums, choir, bells,
     strings, noise — all composed from oscillators + filtered noise
   - The playhead is computed from audioContext.currentTime, so
     progress is exact and seeking is supported.
   ============================================================ */

export interface EngineStatus {
  ready: boolean
  playing: boolean
  loading: boolean
  error: string | null
}

type Listener = (status: EngineStatus) => void

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export const noteName = (n: number) => {
  const names = ['A', 'A#', 'B', 'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#']
  const oct = Math.floor(n / 12) - 1
  return `${names[(((n % 12) + 12) % 12)]}${oct}`
}

const MODE_NOTES: Record<string, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
}

const DEGREE_INDEX: Record<string, number[]> = {
  major: [0, 3, 5, 1, 2, 4, 5, 3],
  minor: [0, 5, 2, 4, 3, 0, 2, 5],
  dorian: [0, 1, 4, 2, 5, 0, 3, 4],
  lydian: [0, 4, 2, 5, 1, 3, 6, 2],
  mixolydian: [0, 2, 5, 1, 4, 0, 3, 5],
  phrygian: [0, 5, 3, 2, 0, 4, 3, 5],
}

/* ————— Deterministic randomness ————— */

function hashStr(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const midiHz = (n: number) => 440 * Math.pow(2, (n - 69) / 12)

/* ————— The engine ————— */

export class ZenRadioEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private compressor: DynamicsCompressorNode | null = null
  private analyser: AnalyserNode | null = null
  private noiseBuffer: AudioBuffer | null = null

  private timer: number | null = null
  private bar = 0
  private nextBarTime = 0
  private startTime = 0        // context time at which playhead == 0
  private pausedAt = 0         // seconds into the track when paused
  private playing = false

  private track: Track | null = null
  private recipe: TrackRecipe | null = null
  private dur = 0

  private listeners = new Set<Listener>()
  private snapshot: EngineStatus = { ready: false, playing: false, loading: false, error: null }
  private status: EngineStatus = this.snapshot

  /** Live status snapshot — components poll via rAF or subscribe. */
  getStatus = (): EngineStatus => this.status

  subscribe = (fn: Listener): (() => void) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  private emit() {
    this.listeners.forEach((l) => l(this.status))
  }

  private setStatus(patch: Partial<EngineStatus>) {
    this.status = { ...this.status, ...patch }
    this.emit()
  }

  /* ————— Graph ————— */

  async ensureContext(): Promise<AudioContext> {
    if (!this.ctx) {
      const AC: typeof AudioContext =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const ctx = new AC({ latencyHint: 'interactive' })
      this.ctx = ctx

      const master = ctx.createGain()
      master.gain.value = 0.85

      const compressor = ctx.createDynamicsCompressor()
      compressor.threshold.value = -18
      compressor.knee.value = 24
      compressor.ratio.value = 3.2
      compressor.attack.value = 0.01
      compressor.release.value = 0.26

      const analyser = ctx.createAnalyser()
      analyser.fftSize = 512
      analyser.smoothingTimeConstant = 0.82

      master.connect(compressor)
      compressor.connect(analyser)
      analyser.connect(ctx.destination)

      this.master = master
      this.compressor = compressor
      void this.compressor
      this.analyser = analyser

      // Pre-render 2s of pink-ish noise for percussion / wind / hiss
      const len = ctx.sampleRate * 2
      const buf = ctx.createBuffer(1, len, ctx.sampleRate)
      const d = buf.getChannelData(0)
      let b0 = 0, b1 = 0, b2 = 0
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1
        b0 = 0.99765 * b0 + white * 0.099
        b1 = 0.963 * b1 + white * 0.2965
        b2 = 0.57 * b2 + white * 1.0526
        d[i] = (b0 + b1 + b2 + white * 0.1848) * 0.16
      }
      this.noiseBuffer = buf

      this.setStatus({ ready: true })
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume()
    return this.ctx
  }

  getAnalyser(): AnalyserNode | null {
    return this.analyser
  }

  /* ————— Transport ————— */

  async load(track: Track, autoplay = true): Promise<void> {
    await this.ensureContext()
    // Full transport reset: stop the scheduler, silence any tail from the
    // previous track, and clear the `playing` flag so the play() below can
    // never see a stale flag paired with a dead clock (which silenced audio
    // on auto-advance / queue jumps).
    this.stopClock()
    this.killVoices()
    this.playing = false
    this.track = track
    this.recipe = track.recipe
    this.dur = track.durationSec
    this.pausedAt = 0
    this.bar = 0
    this.setStatus({ loading: false, error: null })
    if (autoplay) await this.play()
  }

  async play(): Promise<void> {
    if (!this.track) return
    await this.ensureContext()
    const ctx = this.ctx!

    if (this.playing) {
      // Self-heal: nominally playing but the scheduler clock is dead or its
      // anchor is far in the past — resync to "now" instead of dead-returning
      // (which left the transport silent). Bar index continues from where the
      // derived playhead is, so scheduling resumes musically.
      if (this.timer === null || this.nextBarTime < ctx.currentTime - 1) {
        this.nextBarTime = ctx.currentTime + 0.06
        this.startClock()
      }
      return
    }

    this.playing = true
    this.startTime = ctx.currentTime - this.pausedAt
    this.nextBarTime = Math.max(ctx.currentTime + 0.06, this.barStartTime(this.currentBarIndex()))
    this.setStatus({ playing: true, error: null })
    this.startClock()
  }

  pause(): void {
    if (!this.playing || !this.ctx) return
    this.pausedAt = this.getPlayhead()
    this.playing = false
    this.stopClock()
    this.killVoices()
    this.setStatus({ playing: false })
  }

  async toggle(): Promise<void> {
    if (this.playing) this.pause()
    else await this.play()
  }

  stop(): void {
    this.playing = false
    this.stopClock()
    this.killVoices()
    this.pausedAt = 0
    this.bar = 0
    this.setStatus({ playing: false })
  }

  async seek(sec: number): Promise<void> {
    if (!this.track) return
    const target = clamp(sec, 0, this.dur)
    const wasPlaying = this.playing
    this.stopClock()
    this.killVoices()
    this.pausedAt = target
    this.bar = Math.floor(target / this.barLength())
    if (wasPlaying) {
      this.playing = false
      await this.play()
    }
    this.emit()
  }

  /** Seconds into the track. Exact while playing (derived from ctx clock). */
  getPlayhead(): number {
    if (!this.ctx) return this.pausedAt
    if (!this.playing) return this.pausedAt
    return Math.min(this.dur, this.ctx.currentTime - this.startTime)
  }

  getDuration(): number {
    return this.dur
  }

  get currentTrack(): Track | null {
    return this.track
  }

  get isPlaying(): boolean {
    return this.playing
  }

  /** Frequency-domain data for visualizers (0..1 normalized, log-ish bins). */
  getSpectrum(bins = 64): Float32Array | null {
    if (!this.analyser) return null
    const data = new Uint8Array(this.analyser.frequencyBinCount)
    this.analyser.getByteFrequencyData(data)
    const out = new Float32Array(bins)
    const usable = Math.floor(data.length * 0.72)
    for (let i = 0; i < bins; i++) {
      // logarithmic bin mapping
      const lo = Math.floor(Math.pow(i / bins, 1.8) * usable)
      const hi = Math.max(lo + 1, Math.floor(Math.pow((i + 1) / bins, 1.8) * usable))
      let sum = 0
      for (let j = lo; j < hi; j++) sum += data[j]
      out[i] = sum / (hi - lo) / 255
    }
    return out
  }

  getLevel(): number {
    if (!this.analyser || !this.playing) return 0
    const data = new Uint8Array(this.analyser.fftSize)
    this.analyser.getByteTimeDomainData(data)
    let sum = 0
    for (let i = 0; i < data.length; i += 4) {
      const v = (data[i] - 128) / 128
      sum += v * v
    }
    return Math.min(1, Math.sqrt(sum / (data.length / 4)) * 2.2)
  }

  setVolume(v: number): void {
    if (this.master && this.ctx) {
      const t = this.ctx.currentTime
      this.master.gain.cancelScheduledValues(t)
      this.master.gain.setTargetAtTime(clamp(v, 0, 1) * 0.9, t, 0.04)
    }
  }

  /* ————— Musical scheduling ————— */

  private secPerBeat(): number {
    const bpm = this.recipe?.bpm ?? 90
    return 60 / bpm
  }

  private barLength(): number {
    return this.secPerBeat() * 4
  }

  private barStartTime(index: number): number {
    return this.startTime + index * this.barLength()
  }

  private currentBarIndex(): number {
    return Math.max(0, Math.floor(this.getPlayhead() / this.barLength()))
  }

  private startClock() {
    if (this.timer !== null) return
    this.tick()
    this.timer = window.setInterval(() => this.tick(), 25)
  }

  private stopClock() {
    if (this.timer !== null) {
      window.clearInterval(this.timer)
      this.timer = null
    }
  }

  private killVoices() {
    // Long voices are faded at the bus by their own envelopes; a hard panic
    // stop is avoided so pause()/seek() sound musical rather than clicky.
    if (this.master && this.ctx) {
      const t = this.ctx.currentTime
      // quick dip + restore to mask already-scheduled tail
      const g = this.master.gain
      g.cancelScheduledValues(t)
      g.setValueAtTime(g.value, t)
      g.linearRampToValueAtTime(0.0001, t + 0.08)
      g.linearRampToValueAtTime(0.9, t + 0.3)
    }
  }

  private tick() {
    if (!this.ctx || !this.playing || !this.recipe) return
    const ctx = this.ctx
    const lookahead = 0.28

    while (this.nextBarTime < ctx.currentTime + lookahead) {
      const barIndex = this.bar
      const barTime = this.nextBarTime
      const elapsed = barTime - this.startTime

      // Scheduled past tracks ending — near end, schedule final swell
      if (elapsed >= this.dur) break

      this.scheduleBar(barIndex, barTime)
      this.bar = barIndex + 1
      this.nextBarTime += this.barLength()
    }
  }

  /** Compose and schedule one bar of music at absolute time `t0`. */
  private scheduleBar(barIndex: number, t0: number) {
    const r = this.recipe!
    const spb = this.secPerBeat()
    const swing = r.swing * spb * 0.5
    const rand = mulberry32(hashStr(`${r.seed}:${barIndex}`))
    const scale = MODE_NOTES[r.mode] ?? MODE_NOTES.minor
    const degs = DEGREE_INDEX[r.mode] ?? DEGREE_INDEX.minor
    const root = r.root

    const prog = degs[Math.floor(barIndex / 4) % degs.length]
    const energy = r.energy
    const bright = r.brightness
    const has = (k: string) => r.instruments.includes(k as never)
    const inst = has

    // Section shape: intro (bars 0-3) sparse, main, outro (last 4 bars) thin out
    const totalBars = Math.ceil(this.dur / this.barLength())
    const intro = barIndex < 4
    const outro = barIndex >= totalBars - 3
    const densityMul = intro ? 0.45 : outro ? 0.55 : 1
    void densityMul

    // — Chord progression (root position triads + color)
    const chordRoot = root + scale[prog % scale.length]
    const chordType = prog === 3 || prog === 5 ? 1 : 0 // minor-ish color degrees
    const third = chordType ? 3 : 4
    const chord = [chordRoot, chordRoot + third, chordRoot + 7, chordRoot + 10]

    // — Pad: sustained, wide, slow attack
    if (inst('pad') && (!intro || barIndex === 0)) {
      chord.slice(0, 3).forEach((n, i) => {
        this.pad(midiHz(n - 12), t0 + i * 0.02, this.barLength() * 1.05, 0.05 + energy * 0.05, bright)
        this.pad(midiHz(n - 24), t0 + 0.06 + i * 0.02, this.barLength() * 1.05, 0.035, bright * 0.7)
      })
    }

    // — Keys: chord stabs on off-beats or gentle arpeggio
    if (inst('keys')) {
      const pattern = energy > 0.5 ? [0.5, 1.5, 2.5, 3.5] : [1.5, 3.0]
      pattern.forEach((beat, i) => {
        if (rand() < 0.22 + energy * 0.6) {
          const n = chord[Math.floor(rand() * chord.length)] + (rand() < 0.2 ? 12 : 0)
          this.keys(midiHz(n), t0 + beat * spb + (i % 2 ? swing : -swing * 0.5), 0.42, 0.05 + bright * 0.05)
        }
      })
    }

    // — Pluck: melodic sparkle, follows scale
    if (inst('pluck') && !outro) {
      const steps = energy > 0.55 ? [0, 0.75, 1.5, 2.25, 3, 3.5] : [0, 1.5, 3]
      steps.forEach((beat) => {
        if (rand() < 0.3 + energy * 0.55) {
          const deg = scale[Math.floor(rand() * scale.length)]
          const oct = rand() < 0.3 ? 12 : 0
          const n = root + 12 + deg + oct
          this.pluck(midiHz(n), t0 + beat * spb + (Math.floor(beat) % 2 ? swing : 0), 0.06 + energy * 0.05)
        }
      })
    }

    // — Bass: roots & fifths with a walking pattern at higher energy
    if (inst('bass') && !intro) {
      const beats = energy > 0.45 ? [0, 1.5, 2.5, 3.5] : [0, 2]
      beats.forEach((beat, i) => {
        const n = i === beats.length - 1 && rand() < 0.4 ? chordRoot + 7 - 12 : chordRoot - 12
        this.bass(midiHz(n), t0 + beat * spb + (Math.floor(beat) % 2 ? swing : 0), spb * 0.9, 0.09 + energy * 0.07)
      })
    }

    // — Sub: sine anchor on downbeats
    if (inst('sub') && !intro) {
      this.sub(midiHz(chordRoot - 24), t0, spb * 2.2, 0.11)
    }

    // — Strings: slow melodic wash on chord tones
    if (inst('strings') && (barIndex % 2 === 0 || energy > 0.6)) {
      const n = chord[1 + Math.floor(rand() * 2)] + (rand() < 0.4 ? 12 : 0)
      this.strings(midiHz(n), t0 + spb * rand(), this.barLength() * 1.4, 0.045 + energy * 0.03)
    }

    // — Choir: airy vowel pad, occasional
    if (inst('choir') && (barIndex % 8 === 4 || energy > 0.6)) {
      chord.slice(0, 2).forEach((n) => this.choir(midiHz(n + 12), t0, this.barLength() * 1.6, 0.03))
    }

    // — Bell: rare, high sparkle
    if (inst('bell') && rand() < 0.3) {
      const n = root + 24 + scale[Math.floor(rand() * scale.length)]
      this.bell(midiHz(n), t0 + spb * (1 + Math.floor(rand() * 3)), 0.05)
    }

    // — Drums: kick/hat/snare patterns by energy
    if (inst('drums') && !intro) {
      const kickBeats = energy > 0.6 ? [0, 2, 2.75] : energy > 0.35 ? [0, 2.5] : [0]
      kickBeats.forEach((b) => this.kick(t0 + b * spb, 0.5 + energy * 0.4))
      if (energy > 0.3) {
        const hatSteps = 8
        for (let s = 0; s < hatSteps; s++) {
          if (rand() < 0.4 + energy * 0.5) {
            const t = t0 + (s / 2) * spb + (s % 2 ? swing : 0)
            this.hat(t, 0.05 + energy * 0.12, s % 2 === 0)
          }
        }
      }
      if (energy > 0.55 && (barIndex % 4 === 3)) {
        this.snare(t0 + 1 * spb, 0.4)
        this.snare(t0 + 3 * spb, 0.4)
      } else if (energy > 0.4) {
        this.snare(t0 + 2 * spb, 0.3)
      }
    }

    // — Noise: wind / rain texture, very low
    if (inst('noise') && barIndex % 4 === 0) {
      this.wind(t0, this.barLength() * 4, 0.014 + (1 - bright) * 0.02)
    }
  }

  /* ————— Voices ————— */

  private pad(freq: number, t: number, dur: number, amp: number, bright: number) {
    const ctx = this.ctx!
    const out = ctx.createGain()
    out.gain.value = 0

    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 600 + bright * 2400
    filter.Q.value = 0.4

    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.13 + Math.random() * 0.1
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = freq * 0.006
    lfo.connect(lfoGain)

    const partials = [1, 2.001, 2.997]
    partials.forEach((p, i) => {
      const o = ctx.createOscillator()
      o.type = i === 0 ? 'sawtooth' : 'sine'
      o.frequency.value = freq * p
      lfoGain.connect(o.frequency)
      const g = ctx.createGain()
      g.gain.value = i === 0 ? 0.5 : 0.22 / i
      o.connect(g)
      g.connect(filter)
      o.start(t)
      o.stop(t + dur + 0.6)
    })

    filter.connect(out)
    out.connect(this.master!)

    const a = 0.9 + Math.random() * 0.5
    out.gain.setValueAtTime(0, t)
    out.gain.linearRampToValueAtTime(amp, t + a)
    out.gain.setValueAtTime(amp, t + dur * 0.6)
    out.gain.linearRampToValueAtTime(0, t + dur + 0.5)
    lfo.start(t)
    lfo.stop(t + dur + 0.6)
  }

  private keys(freq: number, t: number, dur: number, amp: number) {
    const ctx = this.ctx!
    const out = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 1800
    filter.frequency.exponentialRampToValueAtTime(500, t + dur)

    const o1 = ctx.createOscillator()
    o1.type = 'triangle'
    o1.frequency.value = freq
    const o2 = ctx.createOscillator()
    o2.type = 'sine'
    o2.frequency.value = freq * 2.001
    const g2 = ctx.createGain()
    g2.gain.value = 0.3

    o1.connect(filter)
    o2.connect(g2)
    g2.connect(filter)
    filter.connect(out)
    out.connect(this.master!)

    out.gain.setValueAtTime(0, t)
    out.gain.linearRampToValueAtTime(amp, t + 0.012)
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.9)
    o1.start(t)
    o2.start(t)
    o1.stop(t + dur + 1)
    o2.stop(t + dur + 1)
  }

  private pluck(freq: number, t: number, amp: number) {
    const ctx = this.ctx!
    const out = ctx.createGain()
    const o = ctx.createOscillator()
    o.type = 'triangle'
    o.frequency.value = freq
    const o2 = ctx.createOscillator()
    o2.type = 'sine'
    o2.frequency.value = freq * 2.01
    const g2 = ctx.createGain()
    g2.gain.value = 0.25
    o2.connect(g2)

    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 3200
    filter.frequency.exponentialRampToValueAtTime(700, t + 0.5)

    o.connect(filter)
    g2.connect(filter)
    filter.connect(out)
    out.connect(this.master!)

    out.gain.setValueAtTime(0, t)
    out.gain.linearRampToValueAtTime(amp, t + 0.006)
    out.gain.exponentialRampToValueAtTime(0.0001, t + 0.9)
    o.start(t)
    o2.start(t)
    o.stop(t + 1)
    o2.stop(t + 1)
  }

  private bass(freq: number, t: number, dur: number, amp: number) {
    const ctx = this.ctx!
    const out = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 420

    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.value = freq
    const o2 = ctx.createOscillator()
    o2.type = 'sine'
    o2.frequency.value = freq
    const g2 = ctx.createGain()
    g2.gain.value = 0.6

    o.connect(filter)
    o2.connect(g2)
    g2.connect(filter)
    filter.connect(out)
    out.connect(this.master!)

    out.gain.setValueAtTime(0, t)
    out.gain.linearRampToValueAtTime(amp, t + 0.02)
    out.gain.setValueAtTime(amp * 0.8, t + dur * 0.6)
    out.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12)
    o.start(t)
    o2.start(t)
    o.stop(t + dur + 0.2)
    o2.stop(t + dur + 0.2)
  }

  private sub(freq: number, t: number, dur: number, amp: number) {
    const ctx = this.ctx!
    const out = ctx.createGain()
    const o = ctx.createOscillator()
    o.type = 'sine'
    o.frequency.value = freq
    o.connect(out)
    out.connect(this.master!)

    out.gain.setValueAtTime(0, t)
    out.gain.linearRampToValueAtTime(amp, t + 0.09)
    out.gain.setValueAtTime(amp, t + dur * 0.7)
    out.gain.linearRampToValueAtTime(0, t + dur)
    o.start(t)
    o.stop(t + dur + 0.05)
  }

  private strings(freq: number, t: number, dur: number, amp: number) {
    const ctx = this.ctx!
    const out = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 1500

    ;[1, 1.003, 0.997].forEach((det, i) => {
      const o = ctx.createOscillator()
      o.type = 'sawtooth'
      o.frequency.value = freq * det
      const g = ctx.createGain()
      g.gain.value = i === 0 ? 0.4 : 0.3
      // gentle vibrato
      const vib = ctx.createOscillator()
      vib.frequency.value = 4.5 + i * 0.4
      const vibG = ctx.createGain()
      vibG.gain.value = freq * 0.004
      vib.connect(vibG)
      vibG.connect(o.frequency)
      vib.start(t)
      vib.stop(t + dur + 0.5)
      o.connect(g)
      g.connect(filter)
      o.start(t)
      o.stop(t + dur + 0.5)
    })

    filter.connect(out)
    out.connect(this.master!)
    out.gain.setValueAtTime(0, t)
    out.gain.linearRampToValueAtTime(amp, t + dur * 0.4)
    out.gain.linearRampToValueAtTime(0, t + dur + 0.4)
  }

  private choir(freq: number, t: number, dur: number, amp: number) {
    const ctx = this.ctx!
    const out = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = freq * 2.2
    filter.Q.value = 2.2

    ;[1, 1.5, 2.02].forEach((mult, i) => {
      const o = ctx.createOscillator()
      o.type = 'sawtooth'
      o.frequency.value = freq * mult
      const g = ctx.createGain()
      g.gain.value = [0.5, 0.28, 0.14][i]
      const vib = ctx.createOscillator()
      vib.frequency.value = 5 + Math.random()
      const vibG = ctx.createGain()
      vibG.gain.value = freq * 0.005
      vib.connect(vibG)
      vibG.connect(o.frequency)
      vib.start(t)
      vib.stop(t + dur)
      o.connect(g)
      g.connect(filter)
      o.start(t)
      o.stop(t + dur)
    })

    filter.connect(out)
    out.connect(this.master!)
    out.gain.setValueAtTime(0, t)
    out.gain.linearRampToValueAtTime(amp, t + dur * 0.35)
    out.gain.linearRampToValueAtTime(0, t + dur)
  }

  private bell(freq: number, t: number, amp: number) {
    const ctx = this.ctx!
    const out = ctx.createGain()
    ;[1, 2.76, 5.4].forEach((m, i) => {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = freq * m
      const g = ctx.createGain()
      g.gain.value = [1, 0.3, 0.12][i] * 0.6
      o.connect(g)
      g.connect(out)
      o.start(t)
      o.stop(t + 2.4)
    })
    out.connect(this.master!)
    out.gain.setValueAtTime(0, t)
    out.gain.linearRampToValueAtTime(amp, t + 0.004)
    out.gain.exponentialRampToValueAtTime(0.0001, t + 2.2)
  }

  private kick(t: number, amp: number) {
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    o.type = 'sine'
    const out = ctx.createGain()
    o.frequency.setValueAtTime(120, t)
    o.frequency.exponentialRampToValueAtTime(38, t + 0.11)
    out.gain.setValueAtTime(amp, t)
    out.gain.exponentialRampToValueAtTime(0.001, t + 0.32)
    o.connect(out)
    out.connect(this.master!)
    o.start(t)
    o.stop(t + 0.36)
  }

  private hat(t: number, amp: number, open: boolean) {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer!
    src.playbackRate.value = 1.4
    const filter = ctx.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.value = 7200
    const out = ctx.createGain()
    const dur = open ? 0.09 : 0.035
    out.gain.setValueAtTime(amp, t)
    out.gain.exponentialRampToValueAtTime(0.001, t + dur)
    src.connect(filter)
    filter.connect(out)
    out.connect(this.master!)
    src.start(t, Math.random() * 1.5)
    src.stop(t + dur + 0.05)
  }

  private snare(t: number, amp: number) {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer!
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 1800
    filter.Q.value = 0.8
    const out = ctx.createGain()
    out.gain.setValueAtTime(amp * 0.7, t)
    out.gain.exponentialRampToValueAtTime(0.001, t + 0.18)
    const o = ctx.createOscillator()
    o.type = 'triangle'
    o.frequency.value = 190
    const og = ctx.createGain()
    og.gain.setValueAtTime(amp * 0.5, t)
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.09)
    src.connect(filter)
    filter.connect(out)
    o.connect(og)
    og.connect(out)
    out.connect(this.master!)
    src.start(t, Math.random() * 1.5)
    src.stop(t + 0.25)
    o.start(t)
    o.stop(t + 0.12)
  }

  private wind(t: number, dur: number, amp: number) {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer!
    src.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 500 + Math.random() * 400
    filter.Q.value = 0.5
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.07
    const lfoG = ctx.createGain()
    lfoG.gain.value = 260
    lfo.connect(lfoG)
    lfoG.connect(filter.frequency)
    const out = ctx.createGain()
    out.gain.setValueAtTime(0, t)
    out.gain.linearRampToValueAtTime(amp, t + dur * 0.4)
    out.gain.linearRampToValueAtTime(0, t + dur)
    src.connect(filter)
    filter.connect(out)
    out.connect(this.master!)
    src.start(t)
    src.stop(t + dur + 0.1)
    lfo.start(t)
    lfo.stop(t + dur)
  }

  /* ————— Resume-on-visibility guard ————— */

  async resumeIfSuspended(): Promise<void> {
    if (this.ctx && this.ctx.state === 'suspended') await this.ctx.resume()
  }
}

export const engine = new ZenRadioEngine()
