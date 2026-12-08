import type { DiscoveryParams, AIMoodResult, Track, Palette } from '../lib/types'
import { ALL_TRACKS, ALL_ALBUMS, ALL_ARTISTS, getTrack } from '../data/catalog'
import { PALETTES, lerpPalette } from '../data/palettes'

/* ============================================================
   ZENRADIO-AI · ZENRADIO INTELLIGENCE
   An on-device interpretation + recommendation engine.
   Architecture note: prompt interpretation, ranking and
   explanation generation are service-level functions with a
   stable interface — ready to be backed by a real model
   endpoint (env-configured) without touching UI code.
   ============================================================ */

export interface AIConfig {
  /** Optional remote model endpoint (e.g. an LLM gateway). */
  endpoint?: string
  apiKey?: string
}

let config: AIConfig = {}
export function configureAI(cfg: AIConfig) {
  config = cfg
}

/** Read VITE_AI_ENDPOINT / VITE_AI_KEY at boot when present. */
export function initAIFromEnv() {
  const env = (import.meta as unknown as { env?: Record<string, string> }).env ?? {}
  if (env.VITE_AI_ENDPOINT) {
    config.endpoint = env.VITE_AI_ENDPOINT
    if (env.VITE_AI_KEY) config.apiKey = env.VITE_AI_KEY
  }
}

export type PromptIntent =
  | 'mood' | 'activity' | 'artist-like' | 'era' | 'explore' | 'similar'

export interface PromptAnalysis {
  intent: PromptIntent
  params: DiscoveryParams
  title: string
  narrative: string
  tags: string[]
}

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'for', 'to', 'with', 'me', 'my', 'some', 'something',
  'give', 'find', 'want', 'need', 'play', 'i', 'like', 'sounds', 'sound', 'that', 'this',
  'music', 'please', 'can', 'you', 'show', 'listen', 'listening', 'radio', 'station', 'make',
  'it', 'feel', 'feels', 'is', 'am', 'are', 'on', 'in', 'at', 'while', 'when', 'but', 'just',
])
void STOPWORDS

const TAG_LEXICON: Record<string, string[]> = {
  calm: ['calm', 'calming', 'peaceful', 'quiet', 'relax', 'relaxing', 'relaxed', 'chill', 'chilled', 'soothing', 'serene', 'unwind', 'unwind', 'zen'],
  focus: ['focus', 'focused', 'study', 'studying', 'work', 'working', 'productive', 'productivity', 'concentrate', 'concentration', 'flow', 'writing', 'coding', 'read', 'reading'],
  energetic: ['energetic', 'energy', 'hype', 'workout', 'gym', 'run', 'running', 'party', 'dance', 'dancing', 'upbeat', 'lively', 'move', 'power', 'intense', 'loud', 'pump'],
  driving: ['drive', 'driving', 'road', 'highway', 'cruise', 'cruising', 'car', 'night drive'],
  nocturnal: ['night', 'nighttime', 'late', 'midnight', '2am', '3am', 'late-night', 'overnight', 'after hours', 'nocturnal'],
  melancholic: ['melancholic', 'melancholy', 'sad', 'sad', 'somber', 'bittersweet', 'crying', 'tears', 'heartbreak', 'heartbroken', 'lonely', 'blue', 'nostalgic', 'nostalgia', 'wistful', 'missing'],
  hopeful: ['hopeful', 'hope', 'uplifting', 'inspiring', 'optimistic', 'positive', 'bright', 'sunny', 'joy', 'joyful', 'happy', 'feel-good', 'summer'],
  dreamy: ['dreamy', 'dream', 'floating', 'float', 'drift', 'drifting', 'ethereal', 'surreal', 'hazy', 'fuzzy', 'soft', 'faded', 'underwater', 'cloud', 'clouds'],
  warm: ['warm', 'warmth', 'cozy', 'cosy', 'intimate', 'comfort', 'comforting', 'fireplace', 'blanket', 'home', 'homely', 'hygge'],
  romantic: ['romantic', 'romance', 'love', 'date', 'evening', 'dinner', 'candle', 'candlelight', 'slow dance'],
  epic: ['epic', 'cinematic', 'powerful', 'grand', 'sweeping', 'score', 'soundtrack', 'orchestral', 'trailer', 'heroic'],
  rainy: ['rain', 'rainy', 'storm', 'raining', 'thunder', 'petrichor', 'monsoon'],
  sleepy: ['sleep', 'sleepy', 'sleeping', 'asleep', 'lullaby', 'bedtime', 'insomnia', '3am', 'rest', 'dreamless'],
  organic: ['organic', 'acoustic', 'live', 'unplugged', 'natural', 'real instruments', 'folk', 'guitar', 'woody'],
  electronic: ['electronic', 'synth', 'synths', 'synthesizer', 'synthesizers', 'synthwave', 'retro', '80s', 'eighties', 'retro-futurist', 'arpeggio', 'neon', 'vaporwave', 'techno', 'beats', 'machines', 'modular', 'idm'],
  piano: ['piano', 'keys', 'grand piano', 'keys', 'keyboard', 'fortepiano'],
  minimal: ['minimal', 'minimalism', 'sparse', 'bare', 'stripped', 'less', 'empty', 'simple'],
  atmospheric: ['atmospheric', 'atmosphere', 'ambient', 'ambient', 'soundscape', 'textures', 'texture', 'spacious', 'spaciousness', 'wide', 'big'],
  hazy: ['hazy', 'lofi', 'lo-fi', 'tape', 'cassette', 'vhs', 'vinyl', 'hiss', 'dusty', 'analog'],
  rhythmic: ['rhythmic', 'rhythm', 'groove', 'groovy', 'polyrhythm', 'percussion', 'percussive', 'world', 'afrobeat', 'afro'],
  moody: ['moody', 'dark', 'darker', 'brooding', 'shadowy', 'noir', 'gothic', 'heavy'],
  bright: ['bright', 'shimmering', 'sparkling', 'crystalline', 'crystal', 'clean', 'crisp'],
  vocals: ['vocals', 'vocal', 'singing', 'voice', 'voices', 'sung', 'lyrics', 'words', 'choir', 'choirs'],
  instrumental: ['instrumental', 'no lyrics', 'without vocals', 'wordless'],
  cinematic: ['cinematic', 'film', 'movie', 'filmic', 'score', 'soundtrack'],
  urban: ['urban', 'city', 'downtown', 'metropolis', 'street', 'streets', 'skyline', 'traffic'],
  sunny: ['sunny', 'sunshine', 'summer', 'beach', 'warm weather', 'vacation'],
  deep: ['deep', 'deeply', 'bass', 'sub', 'low end', 'sub-bass', 'heavy low'],
  smooth: ['smooth', 'silky', 'sleek', 'polished', 'easy', 'soulful', 'soul'],
  futuristic: ['futuristic', 'future', 'sci-fi', 'scifi', 'space', 'spaceship', 'cosmic', 'cosmos', 'stars', 'galaxy', 'universe', 'astral'],
  cool: ['cool', 'cold', 'icy', 'frost', 'frosty', 'wintry', 'arctic', 'glacial', 'winter', 'chilly'],
}

/** Multi-word phrases checked before single words. */
const PHRASES: [string, string[]][] = [
  ['nocturnal', ['late-night', 'late night', 'after hours', 'small hours']],
  ['driving', ['night drive', 'road trip', 'long drive']],
  ['hazy', ['lo-fi', 'lo fi', 'tape hiss', 'vinyl crackle']],
  ['urban', ['city pop', 'skyline', 'downtown']],
  ['dreamy', ['under water', 'underwater', 'far away']],
  ['sleepy', ['falling asleep', 'fall asleep', 'go to sleep', 'bedtime']],
  ['warm', ['open fire', 'wood fire', 'fire place']],
  ['electronic', ['drum machine', 'synth pop', 'synth-pop']],
]

/** Small, intentional stylistic touches for titles & narratives. */
const TITLE_PATTERNS = [
  'The {tag} Signal',
  '{tag} Frequencies',
  'Field of {tag}',
  '{tag}, Mostly',
  'A {tag} Transmission',
  'The {tag} Sessions',
  'Notes on {tag}',
  '{tag} Orbit',
  'The {tag} Report',
  'Slow {tag}',
]

const NARRATIVES: Record<string, string[]> = {
  calm: [
    'Everything here breathes slowly — space between notes, patience between chords.',
    'Low stakes, low tempo, high air. The kind of quiet that helps you think.',
  ],
  focus: [
    'Steady, unobtrusive motion — enough music to keep you company, never enough to interrupt.',
    'Built for the long middle of a work session: no hooks to steal, just flow.',
  ],
  energetic: [
    'Forward motion, delivered. Tempos and timbres chosen to move your legs, not just your head.',
    'A straight current of rhythm and bright edges — no stops requested.',
  ],
  driving: [
    'Road-scored: steady tempo like lane markings, synths like streetlights.',
    'For the hour when the road empties and the dashboard becomes an instrument.',
  ],
  nocturnal: [
    'Tuned for the small hours — dimmer timbres, softer attacks, lots of room.',
    'The city at 2am: fewer sounds, each one more meaningful.',
  ],
  melancholic: [
    'Beautiful on purpose. Chords that lean, melodies that remember.',
    'For staring out of windows — a gentle ache, fully honored.',
  ],
  hopeful: [
    'Chords that open upward. Light gets in; that is the whole point.',
    'Optimism without sugar — patient, wide, and quietly bright.',
  ],
  dreamy: [
    'Edges dissolved on purpose: soft attacks, long tails, wide stereo air.',
    'Less a playlist than a suspension — the world, slightly out of focus.',
  ],
  warm: [
    'Wood, tape, and close mics. Everything here sounds held.',
    'A blanket in audio form — close, low, unhurried.',
  ],
  romantic: [
    'Two glasses, dim lights. Slow tempos and chords that lean toward each other.',
    'For the hours when conversation does the driving.',
  ],
  epic: ['Wide-screen strings and patient builds — the score for your establishing shot.'],
  rainy: ['Rain on every surface, rhythms like weather systems passing through.'],
  sleepy: ['Barely-there loops near the edge of audibility — a landing path for consciousness.'],
  organic: ['Fingers on strings, room air in the mix — imperfect, present, alive.'],
  electronic: ['Machines with good manners — precise, pulsing, and oddly emotional.'],
  piano: ['Keys in large rooms, recorded close enough to hear the hammers.'],
  minimal: ['Subtraction as composition. What is removed does half the work.'],
  atmospheric: ['Space as the main instrument — air, distance, and slow color.'],
  hazy: ['Dust on the needle, warmth on the tape. Precision, deliberately blurred.'],
  rhythmic: ['Polyrhythms and patient groove — pattern as a kind of weather.'],
  moody: ['Darker hues, honest weight. Rain feels at home here.'],
  bright: ['Crystalline edges and open filters — clarity as a mood.'],
  vocals: ['Voices up front, used as instruments and oracles.'],
  instrumental: ['No words to follow — just instruments thinking out loud.'],
  cinematic: ['Score logic: every track lands like a scene change.'],
  urban: ['Streetlight frequencies — chrome, glass, distance, buzz.'],
  sunny: ['Sunlight in waveform. Easy, warm, unhurried.'],
  deep: ['Weight you feel before you hear — patient lows doing the lifting.'],
  smooth: ['Sleek, unhurried, polished but never sterile.'],
  futuristic: ['Signals from ten minutes ahead — chrome gardens, patient machines.'],
  cool: ['Northern light in audio: wide, icy, and calm.'],
}

const palettesByTag: Record<string, string> = {
  calm: 'dawn', focus: 'slate', energetic: 'coral', driving: 'violet', nocturnal: 'midnight',
  melancholic: 'noir', hopeful: 'dawn', dreamy: 'lavender', warm: 'honey', romantic: 'rosewood',
  epic: 'lavender', rainy: 'teal', sleepy: 'noir', organic: 'moss', electronic: 'teal',
  piano: 'dawn', minimal: 'slate', atmospheric: 'glacial', hazy: 'rosewood', rhythmic: 'ember',
  moody: 'storm', bright: 'glacial', vocals: 'dawn', instrumental: 'slate', cinematic: 'lavender',
  urban: 'midnight', sunny: 'amber', deep: 'storm', smooth: 'rosewood', futuristic: 'teal',
  cool: 'glacial',
}

function titleCase(s: string): string {
  return s.replace(/\b\w/g, (c) => c.toUpperCase())
}

function analyzePrompt(prompt: string): PromptAnalysis {
  const text = ' ' + prompt.toLowerCase().replace(/[^a-z0-9\s'-]/g, ' ') + ' '
  const words = text.split(/\s+/).filter(Boolean)

  // — Tag detection: phrases first, then words (with naive de-pluralization)
  const found = new Set<string>()
  for (const [tag, phrases] of PHRASES) {
    if (phrases.some((p) => text.includes(p))) found.add(tag)
  }
  for (const w of words) {
    const candidates = [w, w.replace(/(ings|ing|ies|s)$/, '')]
    for (const c of candidates) {
      for (const tag in TAG_LEXICON) {
        if (TAG_LEXICON[tag].includes(c)) {
          found.add(tag)
          break
        }
      }
    }
  }

  // — Intent
  let intent: PromptIntent = 'mood'
  if (/(similar|like this|from here|more of this|same vein)/.test(text)) intent = 'similar'
  else if (/(artist|band|composer|producer)/.test(text) && /(name|called|like)/.test(text)) intent = 'artist-like'
  else if (/(80s|90s|70s|60s|decade|vintage|era|old|retro)/.test(text)) intent = 'era'
  else if (/(discover|something new|surprise|never heard|explore|adventure)/.test(text)) intent = 'explore'
  else if (found.size === 0 && words.length > 0) intent = 'explore'

  // — Params
  let energy: number | null = null
  if (/(energetic|workout|party|dance|loud|intense|pump|gym|run)/.test(text)) energy = 0.85
  else if (/(driving|moving|momentum|forward)/.test(text)) energy = 0.65
  else if (/(focus|study|work|flow)/.test(text)) energy = 0.3
  else if (/(calm|relax|chill|quiet|sleep|unwind|slow)/.test(text)) energy = 0.18

  let brightness: number | null = null
  if (/(bright|sunny|happy|joy|crystal|clear|crisp|summer)/.test(text)) brightness = 0.8
  else if (/(dark|noir|moody|melancholy|melancholic|sad|rain|storm)/.test(text)) brightness = 0.3
  else if (/(night|midnight|late)/.test(text)) brightness = 0.38

  let tempo: number | null = null
  if (/(\d{2,3})\s?bpm/.test(text)) tempo = clamp(parseInt(RegExp.$1, 10), 50, 140)
  if (/(sleep|sleepy|asleep|lullaby)/.test(text)) tempo ??= 60
  else if (/(focus|study|work)/.test(text)) tempo ??= 85
  else if (/(dance|party|energetic)/.test(text)) tempo ??= 118
  else if (/(drive|driving|road)/.test(text)) tempo ??= 105
  if (tempo === null) tempo = 90

  const organic = /(organic|acoustic|folk|guitar|live band|real instruments)/.test(text)
    ? 0.85
    : /(electronic|synth|techno|machines|modular)/.test(text)
      ? 0.12
      : 0.5
  const density = /(minimal|sparse|empty|bare)/.test(text)
    ? 0.2
    : /(lush|rich|full|layered|dense|epic)/.test(text)
      ? 0.8
      : 0.5

  // — Title & narrative
  const tags = [...found].slice(0, 3)
  const leadTag = tags[0] ?? 'wander'
  const pattern = TITLE_PATTERNS[hash(prompt) % TITLE_PATTERNS.length]
  const title = pattern.replace('{tag}', titleCase(leadTag))
  const narrativeParts = tags
    .map((t) => (NARRATIVES[t] ? NARRATIVES[t][hash(prompt + t) % NARRATIVES[t].length] : null))
    .filter(Boolean) as string[]
  let narrative = narrativeParts[0] ?? 'A signal composed from your words — interpreted by the ZenRadio Engine.'
  if (narrativeParts[1]) narrative += ' ' + narrativeParts[1]

  const params: DiscoveryParams = {
    energy: energy ?? 0.5,
    brightness: brightness ?? 0.5,
    tempo,
    organic,
    density,
    tags,
  }

  return { intent, params, title, narrative, tags }
}

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777949)
  }
  return h >>> 0
}

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v))
}

/* ————— Recommendation ————— */

function trackParams(t: Track): { energy: number; brightness: number; tempo: number; organic: number; density: number } {
  const r = t.recipe
  const isOrganic = r.instruments.includes('keys') && !r.instruments.includes('drums')
  const isElectronic = r.instruments.includes('drums')
  const acousticTags = t.tags.filter((x) => ['acoustic', 'organic', 'folk'].includes(x)).length
  const electronicTags = t.tags.filter((x) => ['electronic', 'synth', 'beats', 'retro', 'futuristic'].includes(x)).length
  return {
    energy: r.energy,
    brightness: r.brightness,
    tempo: r.bpm,
    organic: clamp(0.5 + (acousticTags - electronicTags) * 0.18 + (isOrganic ? 0.25 : 0) - (isElectronic ? 0.25 : 0), 0, 1),
    density: clamp(0.25 + r.energy * 0.5 + r.instruments.length * 0.03, 0, 1),
  }
}

function scoreTrack(t: Track, p: DiscoveryParams, seed: number): number {
  const tp = trackParams(t)
  const d = (a: number, b: number) => Math.abs(a - b)
  let score = 1
  score -= d(tp.energy, p.energy) * 2.2
  score -= d(tp.brightness, p.brightness) * 1.6
  score -= d(tp.tempo, p.tempo) / 90
  score -= d(tp.organic, p.organic) * 1.4
  score -= d(tp.density, p.density) * 0.8
  // tag overlap bonus
  let overlap = 0
  for (const tag of p.tags) {
    if (t.tags.some((x) => x.startsWith(tag) || tag.startsWith(x))) overlap += 1
  }
  score += overlap * 0.45
  // deterministic tie-break jitter for variety between identical prompts
  score += (rand01(seed ^ hash(t.id)) - 0.5) * 0.14
  return score
}

function rand01(seed: number): number {
  let t = seed + 0x6d2b79f5
  t = Math.imul(t ^ (t >>> 15), 1 | t)
  t = (t ^ (t >>> 7)) + 0x61c88647
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

function buildPalette(tags: string[]): Palette {
  const keys = tags.map((t) => palettesByTag[t]).filter(Boolean) as string[]
  let pal = PALETTES.midnight
  if (keys.length > 0) {
    pal = PALETTES[keys[0]] ?? PALETTES.midnight
    if (keys[1]) pal = lerpPalette(pal, PALETTES[keys[1]], 0.45)
  }
  return pal
}

/** Main entry: interpret a natural-language prompt and compose a session. */
export function composeFromPrompt(prompt: string): AIMoodResult {
  const seed = hash(prompt)
  const a = analyzePrompt(prompt)

  const scored = ALL_TRACKS
    .map((t) => ({ t, s: scoreTrack(t, a.params, seed) }))
    .sort((x, y) => y.s - x.s)

  // Diversity guard: max 3 tracks per album, 4 per artist
  const perAlbum = new Map<string, number>()
  const perArtist = new Map<string, number>()
  const picked: Track[] = []
  for (const { t } of scored) {
    const al = perAlbum.get(t.albumId) ?? 0
    const ar = perArtist.get(t.artistId) ?? 0
    if (al >= 3 || ar >= 4) continue
    perAlbum.set(t.albumId, al + 1)
    perArtist.set(t.artistId, ar + 1)
    picked.push(t)
    if (picked.length >= 12) break
  }

  return {
    title: a.title,
    narrative: a.narrative,
    trackIds: picked.map((t) => t.id),
    palette: buildPalette(a.params.tags),
    params: a.params,
  }
}

/** "Similar to this" — neighbors in recipe space, biased to shared tags. */
export function composeSimilar(trackId: string, n = 12): AIMoodResult {
  const t = getTrack(trackId)
  if (!t) return composeFromPrompt('something new to discover')
  const p: DiscoveryParams = {
    energy: t.recipe.energy,
    brightness: t.recipe.brightness,
    tempo: t.recipe.bpm,
    organic: trackParams(t).organic,
    density: trackParams(t).density,
    tags: t.tags.slice(0, 4),
  }
  const seed = hash(trackId + ':similar')
  const scored = ALL_TRACKS
    .filter((x) => x.id !== trackId)
    .map((x) => ({ x, s: scoreTrack(x, p, seed) + (x.tags.some((g) => t.tags.includes(g)) ? 0.3 : 0) }))
    .sort((a2, b2) => b2.s - a2.s)

  const picked: Track[] = []
  const perArtist = new Map<string, number>()
  for (const { x } of scored) {
    const ar = perArtist.get(x.artistId) ?? 0
    if (ar >= 3) continue
    perArtist.set(x.artistId, ar + 1)
    picked.push(x)
    if (picked.length >= n) break
  }

  return {
    title: `Derived from “${t.title}”`,
    narrative: `Neighbors of “${t.title}” in tempo, timbre, and mood — the engine's nearest signals.`,
    trackIds: picked.map((x) => x.id),
    palette: t.palette,
    params: p,
  }
}

/* ————— Editorial recommendations (non-prompt based) ————— */

export function aiPicks(seed: number, n = 8): Track[] {
  const rand = rand01(seed)
  const byPlays = [...ALL_TRACKS].sort((a, b) => b.plays - a.plays)
  const picks: Track[] = []
  const perArtist = new Map<string, number>()
  const start = Math.floor(rand * byPlays.length)
  for (let i = 0; i < byPlays.length && picks.length < n; i++) {
    const t = byPlays[(start + i * 7) % byPlays.length]
    const ar = perArtist.get(t.artistId) ?? 0
    if (ar >= 2) continue
    perArtist.set(t.artistId, ar + 1)
    picks.push(t)
  }
  return picks
}

export function discoverNew(seed: number, n = 8): Track[] {
  const perArtist = new Map<string, number>()
  const scored = ALL_TRACKS.map((t) => ({ t, k: rand01(hash(t.id + ':' + seed)) }))
    .sort((a, b) => a.k - b.k)
  const picks: Track[] = []
  for (const { t } of scored) {
    const ar = perArtist.get(t.artistId) ?? 0
    if (ar >= 2) continue
    perArtist.set(t.artistId, ar + 1)
    picks.push(t)
    if (picks.length >= n) break
  }
  return picks
}

export function trending(seed: number, n = 10): Track[] {
  const drift = rand01(seed) * 0.12
  return [...ALL_TRACKS]
    .sort((a, b) => b.plays * (1 + drift) - a.plays)
    .slice(0, n)
}

/* ————— Search ————— */

export interface SearchResults {
  tracks: Track[]
  albums: typeof ALL_ALBUMS
  artists: typeof ALL_ARTISTS
  prompts: string[]
}

export function search(query: string): SearchResults {
  const q = query.trim().toLowerCase()
  if (!q) return { tracks: [], albums: [], artists: [], prompts: [] }

  const trackHits = ALL_TRACKS
    .filter((t) => t.title.toLowerCase().includes(q) || t.tags.some((tag) => tag.includes(q)))
    .slice(0, 10)
  const albumHits = ALL_ALBUMS.filter((a) => a.title.toLowerCase().includes(q)).slice(0, 6)
  const artistHits = ALL_ARTISTS.filter(
    (a) => a.name.toLowerCase().includes(q) || a.genres.some((g) => g.toLowerCase().includes(q)),
  ).slice(0, 6)

  // If no direct hits, treat the query as a natural-language AI prompt
  const prompts = trackHits.length + albumHits.length + artistHits.length === 0 ? [query] : []

  return { tracks: trackHits, albums: albumHits, artists: artistHits, prompts }
}

/* ————— Station sequencing ————— */

export function stationSequence(stationTags: string[], seed: number, n = 40): string[] {
  const tagSet = new Set(stationTags)
  const scored = ALL_TRACKS
    .map((t) => {
      let s = 0
      for (const tag of t.tags) if (tagSet.has(tag)) s += 1
      s += rand01(hash(t.id + seed)) * 0.9
      return { t, s }
    })
    .sort((a, b) => b.s - a.s)

  const out: string[] = []
  const perArtist = new Map<string, number>()
  for (const { t } of scored) {
    const ar = perArtist.get(t.artistId) ?? 0
    if (ar >= 3) continue
    perArtist.set(t.artistId, ar + 1)
    out.push(t.id)
    if (out.length >= n) break
  }
  return out
}
