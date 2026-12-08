import { useEffect, useRef } from 'react'
import { useCurrentPalette } from '../../hooks/useCurrentPalette'
import type { Palette } from '../../lib/types'

/* ============================================================
   ZENRADIO-AI · AMBIENT
   The living environment. Reads the active palette — real cover
   art colours when a track is identified, Engine palettes
   otherwise — and interpolates --tint-1/2/3 over ~1.6s so the
   whole atmosphere glides when the music changes.
   ============================================================ */

type RGB = [number, number, number]

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export function Ambient() {
  const target = useCurrentPalette()
  const paletteRef = useRef<Palette>(target)
  const animRef = useRef(0)

  useEffect(() => {
    const from = paletteRef.current
    const start = performance.now()
    const DUR = 1600

    cancelAnimationFrame(animRef.current)
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / DUR)
      const e = 1 - Math.pow(1 - t, 3) // cubic ease-out
      const mix = (a: RGB, b: RGB): RGB => [
        Math.round(lerp(a[0], b[0], e)),
        Math.round(lerp(a[1], b[1], e)),
        Math.round(lerp(a[2], b[2], e)),
      ]
      const p1 = mix(from.primary, target.primary)
      const p2 = mix(from.secondary, target.secondary)
      const p3 = mix(from.deep, target.deep)
      const root = document.documentElement
      root.style.setProperty('--tint-1', `${Math.round(lerp(p1[0], p3[0], 0.35))}, ${p1[1]}, ${p1[2]}`)
      root.style.setProperty('--tint-2', `${p2.join(', ')}`)
      root.style.setProperty('--tint-3', `${p3.join(', ')}`)
      root.style.setProperty(
        '--ambient',
        `${Math.round(p1[0] * 0.5 + p3[0] * 0.5)}, ${Math.round(p1[1] * 0.5 + p3[1] * 0.5)}, ${Math.round(p1[2] * 0.5 + p3[2] * 0.5)}`,
      )
      if (t < 1) animRef.current = requestAnimationFrame(step)
      else paletteRef.current = target
    }
    animRef.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(animRef.current)
  }, [target])

  return (
    <div className="ambient" aria-hidden>
      <div className="ambient-bloom b1" />
      <div className="ambient-bloom b2" />
      <div className="ambient-bloom b3" />
      <div className="ambient-vignette" />
      <div className="ambient-grain" />
    </div>
  )
}
