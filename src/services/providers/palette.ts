/* ============================================================
   ZENRADIO-AI · ARTWORK → PALETTE
   Reads the actual cover art and extracts the colours that will
   light the room. Real artwork drives the ambient environment:
   cover → colour extraction → lighting → gradients → glass tint.
   ============================================================ */

import type { Palette } from '../../lib/types'
import { cached } from './util'

type RGB = [number, number, number]

interface Hsl {
  h: number
  s: number
  l: number
}

function rgbToHsl(r: number, g: number, b: number): Hsl {
  const rr = r / 255
  const gg = g / 255
  const bb = b / 255
  const max = Math.max(rr, gg, bb)
  const min = Math.min(rr, gg, bb)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) return { h: 0, s: 0, l }
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h: number
  if (max === rr) h = ((gg - bb) / d + (gg < bb ? 6 : 0)) / 6
  else if (max === gg) h = ((bb - rr) / d + 2) / 6
  else h = ((rr - gg) / d + 4) / 6
  return { h: h * 360, s, l }
}

function hslToRgb(h: number, s: number, l: number): RGB {
  const c = (1 - Math.abs(2 * l - 1)) * s
  const hp = ((h % 360) + 360) % 360 / 60
  const x = c * (1 - Math.abs((hp % 2) - 1))
  let r = 0
  let g = 0
  let b = 0
  if (hp < 1) [r, g, b] = [c, x, 0]
  else if (hp < 2) [r, g, b] = [x, c, 0]
  else if (hp < 3) [r, g, b] = [0, c, x]
  else if (hp < 4) [r, g, b] = [0, x, c]
  else if (hp < 5) [r, g, b] = [x, 0, c]
  else [r, g, b] = [c, 0, x]
  const m = l - c / 2
  return [
    Math.round(Math.min(255, Math.max(0, (r + m) * 255))),
    Math.round(Math.min(255, Math.max(0, (g + m) * 255))),
    Math.round(Math.min(255, Math.max(0, (b + m) * 255))),
  ]
}

function loadImage(url: string, timeoutMs = 9000): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    let done = false
    const finish = (fn: () => void) => {
      if (done) return
      done = true
      clearTimeout(timer)
      fn()
    }
    const timer = setTimeout(() => finish(() => reject(new Error('image timeout'))), timeoutMs)
    img.crossOrigin = 'anonymous'
    img.decoding = 'async'
    img.onload = () => finish(() => resolve(img))
    img.onerror = () => finish(() => reject(new Error('image load failed')))
    img.src = url
  })
}

function hashStr(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

async function extract(url: string): Promise<Palette | null> {
  if (typeof document === 'undefined') return null
  let img: HTMLImageElement
  try {
    img = await loadImage(url)
  } catch {
    return null
  }
  const size = 42
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  try {
    ctx.drawImage(img, 0, 0, size, size)
  } catch {
    return null
  }
  let data: Uint8ClampedArray
  try {
    data = ctx.getImageData(0, 0, size, size).data
  } catch {
    return null // tainted canvas — cannot read pixels
  }

  const bins = new Map<number, { n: number; r: number; g: number; b: number; sat: number; light: number }>()
  let avgR = 0
  let avgG = 0
  let avgB = 0
  let avgN = 0

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]
    if (a < 160) continue
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    const { h, s, l } = rgbToHsl(r, g, b)
    avgR += r
    avgG += g
    avgB += b
    avgN++
    // Keep chromatic, mid-luminance pixels for accent colours
    if (s < 0.18 || l < 0.08 || l > 0.94) continue
    const bin = Math.floor(h / 30) % 12
    const cur = bins.get(bin) ?? { n: 0, r: 0, g: 0, b: 0, sat: 0, light: 0 }
    cur.n++
    cur.r += r
    cur.g += g
    cur.b += b
    cur.sat += s
    cur.light += l
    bins.set(bin, cur)
  }

  if (avgN === 0) return null
  const avg: RGB = [Math.round(avgR / avgN), Math.round(avgG / avgN), Math.round(avgB / avgN)]

  const ranked = [...bins.values()]
    .map((b) => ({ ...b, avgSat: b.sat / b.n, avgLight: b.light / b.n }))
    .sort((a, b) => b.n * (0.4 + b.avgSat) - a.n * (0.4 + a.avgSat))

  const mix = (a: RGB, b: RGB, t: number): RGB => [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ]

  // primary: the strongest chromatic cluster, lifted so glass tints read
  const top = ranked[0]
  let primary: RGB
  if (top) {
    const raw: RGB = [Math.round(top.r / top.n), Math.round(top.g / top.n), Math.round(top.b / top.n)]
    const hsl = rgbToHsl(raw[0], raw[1], raw[2])
    primary = hslToRgb(hsl.h, Math.min(0.92, hsl.s * 1.15 + 0.05), Math.min(0.86, Math.max(0.52, hsl.l * 0.98 + 0.1)))
  } else {
    primary = mix(avg, [255, 255, 255], 0.18)
  }

  const second = ranked[1]
  const secondary: RGB = second
    ? hslToRgb(
        rgbToHsl(Math.round(second.r / second.n), Math.round(second.g / second.n), Math.round(second.b / second.n)).h,
        0.45,
        0.68,
      )
    : mix(primary, [255, 255, 255], 0.4)

  const deepHsl = rgbToHsl(avg[0], avg[1], avg[2])
  const deep = hslToRgb(deepHsl.h, Math.min(0.6, deepHsl.s * 0.9), Math.max(0.08, Math.min(0.2, deepHsl.l * 0.22)))

  return {
    primary,
    secondary,
    deep,
    angle: (hashStr(url) % 220) + 70,
  }
}

/** Cached palette extraction for an artwork URL. */
export function paletteFromArtwork(url: string): Promise<Palette | null> {
  return cached(`palette:${url}`, 60 * 24 * 60 * 60 * 1000, () => extract(url), { persist: true })
}
