/* ============================================================
   ZENRADIO-AI · DOMAIN TYPES
   ============================================================ */

export type Mode = 'major' | 'minor' | 'dorian' | 'lydian' | 'mixolydian' | 'phrygian'

export type InstrumentKey =
  | 'pad' | 'keys' | 'pluck' | 'bass' | 'sub' | 'drums' | 'choir' | 'bell' | 'strings' | 'noise'

/** Parameters that drive the generative audio engine for one track. */
export interface TrackRecipe {
  bpm: number
  root: number          // MIDI root note (e.g. 57 = A3)
  mode: Mode
  energy: number        // 0..1 — rhythmic density & brightness of arrangement
  brightness: number    // 0..1 — filter openness, timbre
  swing: number         // 0..0.5
  instruments: InstrumentKey[]
  seed: number
}

export interface Palette {
  /** Three dominant RGB tuples driving the ambient environment. */
  primary: [number, number, number]
  secondary: [number, number, number]
  deep: [number, number, number]
  /** Artwork gradient angle, degrees. */
  angle: number
}

export interface Track {
  id: string
  title: string
  artistId: string
  albumId: string
  durationSec: number
  plays: number
  tags: string[]        // mood / genre descriptors used by search & AI
  recipe: TrackRecipe
  palette: Palette
  scene: string         // one-line editorial description
}

export interface Album {
  id: string
  title: string
  artistId: string
  year: number
  description: string
  palette: Palette
  trackIds: string[]
}

export interface Artist {
  id: string
  name: string
  tagline: string
  bio: string
  genres: string[]
  era: string
  palette: Palette
  monthlyListeners: number
  albumIds: string[]
}

export interface Station {
  id: string
  name: string
  tagline: string
  description: string
  curator: string       // e.g. "Curated by the ZenRadio Engine"
  kind: 'mood' | 'genre' | 'era' | 'activity'
  palette: Palette
  tags: string[]
  energy: number
  /** Tags that match tracks for the auto-built sequence. */
  matchTags: string[]
}

export interface MoodPreset {
  id: string
  label: string
  hint: string
  tags: string[]
  palette: Palette
  prompts: string[]     // example natural-language prompts
}

export type Page =
  | { name: 'home' }
  | { name: 'radio' }
  | { name: 'station'; id: string }
  | { name: 'discover' }
  | { name: 'search' }
  | { name: 'library' }
  | { name: 'album'; id: string }
  | { name: 'artist'; id: string }
  | { name: 'moods' }
  | { name: 'explore' }
  | { name: 'country'; code: string; countryName: string }
  | { name: 'genre'; tag: string; siblings?: string[] }
  | { name: 'language'; lang: string }
  | { name: 'region'; country: string; state: string }
  | { name: 'radioStation'; station: import('../services/providers/types').RadioStation }

export interface SearchResult {
  tracks: Track[]
  albums: Album[]
  artists: Artist[]
  stations: Station[]
  moods: MoodPreset[]
}

export interface AIMoodResult {
  title: string          // e.g. "Late-Night Drive"
  narrative: string      // one elegant sentence explaining the choice
  trackIds: string[]
  palette: Palette
  params: DiscoveryParams
}

export interface DiscoveryParams {
  energy: number        // 0..1
  brightness: number    // 0..1
  tempo: number         // target bpm midpoint
  organic: number       // 0..1 acoustic vs electronic
  density: number       // 0..1 arrangement density
  tags: string[]
}

export interface TrackCredit {
  writtenBy: string
  producedBy: string
  mixedBy: string
}
