import { useEffect, useRef, useState } from 'react'

/* ============================================================
   Player clock — rAF polling of the engine's audio-clock-based
   playhead. Keeps precise time out of React state.
   ============================================================ */

import { engine } from '../audio/engine'

export interface ClockState {
  playhead: number
  duration: number
  level: number
  playing: boolean
}

/** Poll the engine once per animation frame; throttled re-render via state. */
export function usePlayerClock(active = true): ClockState {
  const [state, setState] = useState<ClockState>({ playhead: 0, duration: 0, level: 0, playing: false })
  const raf = useRef(0)
  const last = useRef({ head: -1, dur: -1, playing: false })

  useEffect(() => {
    if (!active) return
    const tick = () => {
      const head = engine.getPlayhead()
      const dur = engine.getDuration()
      const playing = engine.isPlaying
      const lvl = engine.getLevel()
      const l = last.current
      if (Math.abs(head - l.head) > 0.05 || dur !== l.dur || playing !== l.playing) {
        last.current = { head, dur, playing }
        setState((s) => ({ ...s, playhead: head, duration: dur, playing, level: lvl }))
      }
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [active])

  return state
}

/** Media-style time format m:ss */
export function fmtTime(sec: number): string {
  if (!isFinite(sec) || sec < 0) return '0:00'
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

/** "2.4M" style play counts */
export function fmtPlays(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M'
  if (n >= 1_000) return Math.round(n / 1000) + 'K'
  return String(n)
}

/** "5 min ago" style relative time */
export function fmtAgo(ts: number): string {
  const d = Date.now() - ts
  const mins = Math.floor(d / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs} hr ago`
  const days = Math.floor(hrs / 24)
  if (days === 1) return 'yesterday'
  if (days < 7) return `${days} days ago`
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
