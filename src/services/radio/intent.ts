/* ============================================================
   ZENRADIO-AI · RADIO INTENT
   Turns a plain-language request into a real directory query:
   country, city/region, language, genre, format and era — all
   grounded in metadata that the station directory actually has.
   No hallucination: every parsed dimension becomes a filter.
   ============================================================ */

import { ALL_CATEGORIES } from '../../data/taxonomy'
import type { StationQuery } from '../providers/types'

/* ————— Country adjectives & names → ISO codes ————— */

const COUNTRY_WORDS: Record<string, string> = {
  // adjectives
  japanese: 'JP', korean: 'KR', chinese: 'CN', mandarin: 'CN', cantonese: 'CN',
  indian: 'IN', hindi: 'IN', tamil: 'IN', telugu: 'IN', punjabi: 'IN', bengali: 'IN', marathi: 'IN',
  french: 'FR', german: 'DE', spanish: 'ES', italian: 'IT', portuguese: 'PT', brazilian: 'BR',
  dutch: 'NL', belgian: 'BE', swiss: 'CH', austrian: 'AT', swedish: 'SE', norwegian: 'NO',
  danish: 'DK', finnish: 'FI', polish: 'PL', czech: 'CZ', greek: 'GR', turkish: 'TR',
  russian: 'RU', ukrainian: 'UA', thai: 'TH', indonesian: 'ID', malay: 'MY', vietnamese: 'VN',
  filipino: 'PH', singaporean: 'SG', australian: 'AU', kiwi: 'NZ', 'new zealander': 'NZ',
  american: 'US', british: 'GB', english: 'GB', irish: 'IE', scottish: 'GB', welsh: 'GB',
  canadian: 'CA', mexican: 'MX', argentinian: 'AR', chilean: 'CL', colombian: 'CO',
  peruvian: 'PE', venezuelan: 'VE', cuban: 'CU', nigerian: 'NG', kenyan: 'KE',
  'south african': 'ZA', ghanaian: 'GH', egyptian: 'EG', moroccan: 'MA', tunisian: 'TN',
  algerian: 'DZ', saudi: 'SA', emirati: 'AE', qatari: 'QA', israeli: 'IL', lebanese: 'LB',
  iranian: 'IR', iraqi: 'IQ', pakistani: 'PK', bangladeshi: 'BD', nepali: 'NP', lankan: 'LK',
  taiwanese: 'TW', romanian: 'RO', hungarian: 'HU', bulgarian: 'BG', croatian: 'HR',
  serbian: 'RS', slovak: 'SK', icelandic: 'IS', nigerien: 'NE',
  // names commonly written directly
  japan: 'JP', korea: 'KR', china: 'CN', india: 'IN', france: 'FR', germany: 'DE', spain: 'ES',
  italy: 'IT', portugal: 'PT', brazil: 'BR', netherlands: 'NL', belgium: 'BE', switzerland: 'CH',
  austria: 'AT', sweden: 'SE', norway: 'NO', denmark: 'DK', finland: 'FI', poland: 'PL',
  greece: 'GR', turkey: 'TR', 'türkiye': 'TR', russia: 'RU', thailand: 'TH', indonesia: 'ID',
  malaysia: 'MY', vietnam: 'VN', philippines: 'PH', singapore: 'SG', australia: 'AU',
  'new zealand': 'NZ', usa: 'US', 'united states': 'US', america: 'US', 'united kingdom': 'GB',
  uk: 'GB', england: 'GB', ireland: 'IE', canada: 'CA', mexico: 'MX', argentina: 'AR',
  chile: 'CL', colombia: 'CO', peru: 'PE', cuba: 'CU', nigeria: 'NG', kenya: 'KE',
  'south africa': 'ZA', ghana: 'GH', egypt: 'EG', morocco: 'MA', tunisia: 'TN', algeria: 'DZ',
  'saudi arabia': 'SA', uae: 'AE', dubai: 'AE', qatar: 'QA', israel: 'IL',
  lebanon: 'LB', iran: 'IR', iraq: 'IQ', pakistan: 'PK', bangladesh: 'BD', nepal: 'NP',
  'sri lanka': 'LK', taiwan: 'TW', romania: 'RO', hungary: 'HU', bulgaria: 'BG', croatia: 'HR',
  serbia: 'RS', iceland: 'IS',
}

/** City → country + optional region, used to bias name search by place. */
const CITY_HINTS: Record<string, { code: string; state?: string }> = {
  tokyo: { code: 'JP', state: 'Tokyo' }, osaka: { code: 'JP' }, kyoto: { code: 'JP' },
  seoul: { code: 'KR' }, busan: { code: 'KR' },
  beijing: { code: 'CN' }, shanghai: { code: 'CN' }, 'hong kong': { code: 'HK' }, taipei: { code: 'TW' },
  mumbai: { code: 'IN', state: 'Maharashtra' }, delhi: { code: 'IN', state: 'Delhi' },
  bangalore: { code: 'IN' }, bengaluru: { code: 'IN' }, chennai: { code: 'IN' },
  kolkata: { code: 'IN' }, hyderabad: { code: 'IN' }, kerala: { code: 'IN' },
  paris: { code: 'FR' }, marseille: { code: 'FR' }, lyon: { code: 'FR' },
  london: { code: 'GB' }, manchester: { code: 'GB' }, liverpool: { code: 'GB' },
  berlin: { code: 'DE', state: 'Berlin' }, munich: { code: 'DE' }, hamburg: { code: 'DE' },
  frankfurt: { code: 'DE' }, cologne: { code: 'DE' },
  amsterdam: { code: 'NL' }, rotterdam: { code: 'NL' },
  brussels: { code: 'BE' }, geneva: { code: 'CH' }, zurich: { code: 'CH' }, vienna: { code: 'AT' },
  stockholm: { code: 'SE' }, oslo: { code: 'NO' }, copenhagen: { code: 'DK' }, helsinki: { code: 'FI' },
  warsaw: { code: 'PL' }, prague: { code: 'CZ' }, athens: { code: 'GR' }, istanbul: { code: 'TR' },
  moscow: { code: 'RU' }, kyiv: { code: 'UA' }, bangkok: { code: 'TH' },
  jakarta: { code: 'ID' }, bali: { code: 'ID' }, 'kuala lumpur': { code: 'MY' },
  manila: { code: 'PH' }, singapore: { code: 'SG' }, hanoi: { code: 'VN' }, 'ho chi minh': { code: 'VN' },
  sydney: { code: 'AU' }, melbourne: { code: 'AU' }, brisbane: { code: 'AU' }, auckland: { code: 'NZ' },
  'new york': { code: 'US', state: 'New York' }, 'los angeles': { code: 'US', state: 'California' },
  chicago: { code: 'US', state: 'Illinois' }, houston: { code: 'US', state: 'Texas' },
  miami: { code: 'US', state: 'Florida' }, seattle: { code: 'US', state: 'Washington' },
  detroit: { code: 'US', state: 'Michigan' }, nashville: { code: 'US', state: 'Tennessee' },
  boston: { code: 'US', state: 'Massachusetts' }, atlanta: { code: 'US', state: 'Georgia' },
  toronto: { code: 'CA' }, vancouver: { code: 'CA' }, montreal: { code: 'CA' },
  'mexico city': { code: 'MX' }, guadalajara: { code: 'MX' },
  'sao paulo': { code: 'BR' }, 'são paulo': { code: 'BR' }, 'rio de janeiro': { code: 'BR' },
  buenos: { code: 'AR' }, santiago: { code: 'CL' }, bogota: { code: 'CO' },
  lima: { code: 'PE' }, havana: { code: 'CU' },
  lagos: { code: 'NG' }, nairobi: { code: 'KE' }, johannesburg: { code: 'ZA' },
  'cape town': { code: 'ZA' }, accra: { code: 'GH' },
  cairo: { code: 'EG' }, casablanca: { code: 'MA' }, riyadh: { code: 'SA' }, dubai: { code: 'AE' },
  'abu dhabi': { code: 'AE' }, doha: { code: 'QA' }, 'tel aviv': { code: 'IL' },
  beirut: { code: 'LB' }, tehran: { code: 'IR' }, karachi: { code: 'PK' },
  dhaka: { code: 'BD' }, kathmandu: { code: 'NP' },
}

/** Language words (kept separate from country adjectives where they differ). */
const LANGUAGE_WORDS = new Set([
  'hindi', 'urdu', 'tamil', 'telugu', 'bengali', 'marathi', 'kannada', 'malayalam', 'gujarati',
  'punjabi', 'nepali', 'sinhala', 'arabic', 'hebrew', 'persian', 'farsi', 'turkish', 'greek',
  'russian', 'ukrainian', 'polish', 'czech', 'slovak', 'hungarian', 'romanian', 'bulgarian',
  'serbian', 'croatian', 'german', 'french', 'spanish', 'portuguese', 'italian', 'dutch',
  'swedish', 'norwegian', 'danish', 'finnish', 'icelandic', 'estonian', 'latvian', 'lithuanian',
  'japanese', 'korean', 'chinese', 'mandarin', 'cantonese', 'thai', 'vietnamese', 'indonesian',
  'malay', 'tagalog', 'filipino', 'swahili', 'amharic', 'hausa', 'yoruba', 'zulu', 'afrikaans',
  'english', 'gaelic', 'welsh', 'catalan', 'basque', 'galician',
])

/** Era / decade words → the directory's decade tags. */
const ERA_TAGS: Record<string, string> = {
  '50s': '50s', 'fifties': '50s', '60s': '60s', 'sixties': '60s', '70s': '70s', 'seventies': '70s',
  '80s': '80s', 'eighties': '80s', '90s': '90s', 'nineties': '90s', '00s': '2000s',
  '2000s': '2000s', '2010s': '2010s', 'oldies': 'oldies', 'classic': 'oldies',
}

export interface RadioIntent {
  /** Free-text remainder (usually a station-name word like a city). */
  text?: string
  countryCode?: string
  /** Region/state name when confidently identified from a city hint. */
  state?: string
  language?: string
  /** AND-matched primary tags (max 2). */
  tags: string[]
  /** Single OR-ish tag (the second one when two exist). */
  secondaryTag?: string
  /** Human-readable interpretation pieces (for the UI). */
  chips: string[]
  /** True when any structured signal was found. */
  structured: boolean
}

const STOPWORDS = new Set([
  'i', 'want', 'me', 'find', 'play', 'give', 'something', 'some', 'a', 'an', 'the', 'for', 'to',
  'music', 'radio', 'station', 'stations', 'from', 'in', 'on', 'at', 'of', 'and', 'or', 'with',
  'like', 'that', 'sounds', 'sound', 'please', 'can', 'you', 'get', 'show', 'similar', 'anything',
  'listening', 'listen', 'put', 'on', 'now', 'right', 'songs', 'song', 'tracks', 'track',
  'chill', 'vibe', 'vibes', 'good', 'best', 'top', 'some',
])

/**
 * Non-music format words. ZenRadio is music-only: these words are
 * stripped from the free-text remainder so a prompt like “sports
 * radio germany” narrows to germany, never a sports outlet.
 */
const NON_MUSIC_WORDS = new Set([
  'news', 'newscast', 'talk', 'talkback', 'sports', 'sport', 'business', 'finance',
  'markets', 'politics', 'podcast', 'podcasts', 'weather', 'traffic', 'interviews',
  'interview', 'debate', 'debates', 'discussion', 'comedy', 'education', 'religion',
])

export function parseRadioIntent(raw: string): RadioIntent {
  const q = raw.toLowerCase().trim()
  const chips: string[] = []
  let countryCode: string | undefined
  let state: string | undefined
  let language: string | undefined
  const tags: string[] = []

  /* ————— Place hints first (longest match wins, cities before countries) ————— */
  let work = q

  // City hints (with region)
  const cityKeys = Object.keys(CITY_HINTS).sort((a, b) => b.length - a.length)
  let cityMatched: string | undefined
  for (const k of cityKeys) {
    if (work.includes(k)) {
      const hint = CITY_HINTS[k]
      countryCode = hint.code
      state = hint.state
      cityMatched = k
      work = work.replace(k, ' ')
      chips.push(placeChip(k))
      break
    }
  }

  // Country names / adjectives
  if (!countryCode) {
    const countryKeys = Object.keys(COUNTRY_WORDS).sort((a, b) => b.length - a.length)
    for (const k of countryKeys) {
      if (work.includes(k)) {
        countryCode = COUNTRY_WORDS[k]
        work = work.replace(k, ' ')
        chips.push(countryChip(countryCode))
        break
      }
    }
  }

  /* ————— Language ————— */
  const words = work.split(/[^a-z0-9']+/).filter(Boolean)
  for (const w of words) {
    if (LANGUAGE_WORDS.has(w)) {
      language = w
      chips.push(`${w[0].toUpperCase()}${w.slice(1)}`)
      work = work.replace(w, ' ')
      // A language strongly implies its home countries when none given
      if (!countryCode && LANGUAGE_HOME[w]) {
        countryCode = LANGUAGE_HOME[w]
        chips.push(countryChip(countryCode))
      }
      break
    }
  }

  /* ————— Era ————— */
  for (const w of words) {
    if (ERA_TAGS[w]) {
      tags.push(ERA_TAGS[w])
      chips.push(ERA_TAGS[w].toUpperCase())
      work = work.replace(w, ' ')
      break
    }
  }

  /* ————— Genre / format ————— */
  for (const cat of ALL_CATEGORIES) {
    const candidates = [cat.tag, ...cat.siblings]
    for (const cand of candidates) {
      if (tags.length >= 2) break
      if (work.includes(cand)) {
        tags.push(cand)
        chips.push(cat.label)
        work = work.replace(cand, ' ')
        if (cat.tag !== cand && !tags.includes(cat.tag) && tags.length < 2) tags.push(cat.tag)
        break
      }
    }
    if (tags.length >= 2) break
  }

  /* ————— Free text remainder ————— */
  const leftover = work
    .split(/[^a-z0-9']+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w) && !NON_MUSIC_WORDS.has(w))
    .join(' ')
    .trim()

  const text = leftover.length >= 3 ? leftover : cityMatched && !state ? cityMatched : undefined

  return {
    text,
    countryCode,
    state,
    language,
    tags: tags.slice(0, 2),
    secondaryTag: tags.length === 2 ? tags[1] : undefined,
    chips,
    structured: Boolean(countryCode || language || tags.length > 0 || text),
  }
}

const LANGUAGE_HOME: Record<string, string> = {
  hindi: 'IN', urdu: 'PK', tamil: 'IN', telugu: 'IN', bengali: 'BD', marathi: 'IN',
  kannada: 'IN', malayalam: 'IN', gujarati: 'IN', punjabi: 'IN', nepali: 'NP',
  arabic: 'SA', hebrew: 'IL', persian: 'IR', turkish: 'TR', greek: 'GR', russian: 'RU',
  ukrainian: 'UA', polish: 'PL', czech: 'CZ', german: 'DE', french: 'FR', spanish: 'ES',
  portuguese: 'BR', italian: 'IT', dutch: 'NL', swedish: 'SE', norwegian: 'NO',
  danish: 'DK', finnish: 'FI', japanese: 'JP', korean: 'KR', chinese: 'CN', mandarin: 'CN',
  thai: 'TH', vietnamese: 'VN', indonesian: 'ID', malay: 'MY', swahili: 'KE',
  amharic: 'ET', hausa: 'NG', yoruba: 'NG', zulu: 'ZA', afrikaans: 'ZA', english: 'GB',
}

function placeChip(city: string): string {
  return city.replace(/\b[a-z]/g, (c) => c.toUpperCase())
}

function countryChip(code: string): string {
  const entry = Object.entries(COUNTRY_WORDS).find(([, c]) => c === code)
  if (!entry) return code
  const name = entry[0]
  return name.replace(/\b[a-z]/g, (c) => c.toUpperCase())
}

/** Build the real directory query from a parsed intent. */
export function intentToQuery(intent: RadioIntent, limit = 30): StationQuery | null {
  if (!intent.structured) return null
  const q: StationQuery = { limit, order: 'votes' }
  if (intent.countryCode) q.countryCode = intent.countryCode
  if (intent.state) q.state = intent.state
  if (intent.language) q.language = intent.language
  if (intent.tags.length > 0) q.tags = [intent.tags[0]]
  if (intent.secondaryTag) q.anyTags = [intent.secondaryTag]
  if (intent.text) q.text = intent.text
  return q
}

/** One-line honest description of how the request was interpreted. */
export function describeIntent(intent: RadioIntent, original: string): string {
  const parts: string[] = []
  if (intent.tags.length > 0) parts.push(`tagged ${intent.tags.join(' + ')}`)
  if (intent.language) parts.push(`in ${intent.language}`)
  if (intent.countryCode) parts.push(`from ${countryChip(intent.countryCode)}`)
  if (intent.state) parts.push(`around ${intent.state}`)
  if (intent.text) parts.push(`matching “${intent.text}”`)
  if (parts.length === 0) {
    return `Searching live stations for “${original.trim()}”.`
  }
  return `Reading “${original.trim()}” as live stations ${parts.join(', ')}.`
}
