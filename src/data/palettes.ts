import type { Palette } from '../lib/types'

/* ============================================================
   ZENRADIO-AI · PALETTES
   A curated set of atmospheres. Each palette drives:
   artwork gradient → ambient background bloom → glass tint →
   surrounding light. Pure RGB, ready for --tint-* variables.
   ============================================================ */

export const PALETTES: Record<string, Palette> = {
  dawn:        { primary: [214, 154, 118], secondary: [233, 196, 160], deep: [92, 60, 58],  angle: 135 },
  ember:       { primary: [186, 108, 84],  secondary: [222, 158, 116], deep: [74, 42, 44],  angle: 150 },
  midnight:    { primary: [86, 104, 158],  secondary: [132, 128, 186], deep: [26, 32, 62],  angle: 210 },
  glacial:     { primary: [132, 164, 190], secondary: [186, 206, 220], deep: [44, 62, 84],  angle: 195 },
  amber:       { primary: [196, 146, 88],  secondary: [222, 186, 130], deep: [80, 54, 34],  angle: 140 },
  coral:       { primary: [216, 122, 116], secondary: [238, 176, 148], deep: [90, 48, 56],  angle: 160 },
  violet:      { primary: [122, 100, 168], secondary: [166, 140, 200], deep: [44, 34, 78],  angle: 225 },
  lavender:    { primary: [156, 134, 178], secondary: [198, 178, 214], deep: [58, 48, 84],  angle: 230 },
  moss:        { primary: [106, 130, 96],  secondary: [148, 168, 128], deep: [38, 52, 38],  angle: 120 },
  slate:       { primary: [96, 112, 128],  secondary: [140, 156, 172], deep: [30, 40, 52],  angle: 200 },
  rust:        { primary: [158, 96, 74],   secondary: [196, 138, 106], deep: [62, 36, 32],  angle: 145 },
  teal:        { primary: [76, 138, 140],  secondary: [124, 182, 178], deep: [22, 52, 56],  angle: 175 },
  noir:        { primary: [104, 110, 122], secondary: [150, 156, 166], deep: [28, 30, 38],  angle: 205 },
  honey:       { primary: [210, 168, 92],  secondary: [236, 212, 150], deep: [92, 66, 30],  angle: 130 },
  storm:       { primary: [92, 100, 116],  secondary: [128, 138, 154], deep: [24, 30, 42],  angle: 215 },
  rosewood:    { primary: [172, 100, 110], secondary: [210, 148, 152], deep: [70, 36, 48],  angle: 155 },
}

export const DEFAULT_PALETTE: Palette = PALETTES.midnight

export function paletteOf(name: keyof typeof PALETTES | string | undefined): Palette {
  return (name && PALETTES[name]) || DEFAULT_PALETTE
}

/** Blend two palettes by t (0 = a, 1 = b). Used for smooth ambient transitions. */
export function lerpPalette(a: Palette, b: Palette, t: number): Palette {
  const l = (x: [number, number, number], y: [number, number, number]): [number, number, number] => [
    Math.round(x[0] + (y[0] - x[0]) * t),
    Math.round(x[1] + (y[1] - x[1]) * t),
    Math.round(x[2] + (y[2] - x[2]) * t),
  ]
  return {
    primary: l(a.primary, b.primary),
    secondary: l(a.secondary, b.secondary),
    deep: l(a.deep, b.deep),
    angle: a.angle + (b.angle - a.angle) * t,
  }
}
