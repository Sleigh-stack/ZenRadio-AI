import { memo } from 'react'
import type { Palette } from '../../lib/types'

/* ============================================================
   ZENRADIO-AI · ARTWORK
   Every release gets generative cover art derived from its
   palette — layered gradients, a specular sweep, and grain.
   Deterministic per palette+angle+seed, GPU-friendly.
   ============================================================ */

interface ArtworkProps {
  palette: Palette
  seed?: string
  size?: number | string
  radius?: number
  className?: string
  style?: React.CSSProperties
  motionless?: boolean
}

function hashStr(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function ArtworkBase({ palette, seed = '', size = '100%', radius = 14, className, style, motionless }: ArtworkProps) {
  const h = hashStr(seed || String(palette.angle))
  const a1 = (h % 40) - 20
  const a2 = ((h >> 3) % 30) - 15
  const [r, g, b] = palette.primary
  const [r2, g2, b2] = palette.secondary
  const [r3, g3, b3] = palette.deep

  return (
    <div
      className={`artwork ${className ?? ''}`}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        background: `
          radial-gradient(120% 90% at ${88 + a2}% ${8 + a1}%,
            rgba(${r2},${g2},${b2},0.95) 0%,
            rgba(${r},${g},${b},0.92) 32%,
            rgba(${r3},${g3},${b3},0.98) 74%,
            rgb(${Math.round(r3 * 0.55)},${Math.round(g3 * 0.55)},${Math.round(b3 * 0.55)}) 100%)
        `,
        ...style,
      }}
    >
      {/* specular sweep */}
      <div
        className="artwork-sheen"
        style={{
          background: `linear-gradient(${palette.angle + a1}deg, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.05) 26%, transparent 42%, transparent 58%, rgba(255,255,255,0.12) 84%, rgba(255,255,255,0.3) 100%)`,
        }}
      />
      {/* secondary bloom */}
      <div
        className="artwork-bloom"
        style={{
          background: `radial-gradient(60% 60% at ${18 + a1}% ${82 - a2}%, rgba(${r2},${g2},${b2},0.55), transparent 70%)`,
        }}
      />
      {/* inner shadow rim */}
      <div className="artwork-rim" />
      {!motionless && <div className="artwork-grain" />}
    </div>
  )
}

export const Artwork = memo(ArtworkBase)
