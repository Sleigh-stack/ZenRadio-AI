/* ============================================================
   ZENRADIO-AI · STATION CONTENT FILTER (music-only)
   ZenRadio is a music experience. The live directory still
   contains news, sport, talk and business outlets — this filter
   drops them at the boundary so no surface ever shows them.

   Decision inputs are station name + tags, judged in tiers:
   a decisive tag-label alone is enough, name-level signals add
   weight, and music-hint tags/names keep genuinely musical
   stations (e.g. a jazz outlet tagged 'public radio') alive.
   ============================================================ */

import { collapseWhitespace } from './util'

/** Tags that unambiguously mark non-music broadcast formats. */
const NON_MUSIC_TAGS = new Set([
  'news', 'news talk', 'talk', 'talk radio', 'information', 'sports', 'sport',
  'sports talk', 'football', 'soccer', 'basketball', 'cricket', 'baseball',
  'business', 'commerce', 'finance', 'economy', 'markets', 'stocks', 'trading',
  'politics', 'politique', 'politica', 'politik', 'podcast', 'podcasts',
  'traffic', 'weather', 'noticias', 'actualité', 'nachrichten', 'haber',
  'discussion', 'interview', 'call-in', 'public radio', 'local news',
  'comedy', 'humor', 'entertainment', 'education', 'university', 'college',
  'kids', 'children', 'cartoon', 'religious', 'quran', 'islam',
  'catholic', 'christian talk', 'bible', 'gospel talk', 'religious talk',
  'ard', 'dr Kultur', 'community radio',
])

/** Format tags so decisive they outweigh any music tag beside them. */
const DECISIVE_TAGS = new Set([
  'news', 'news talk', 'talk', 'talk radio', 'information', 'sports', 'sport',
  'sports talk', 'football', 'soccer', 'basketball', 'cricket', 'baseball',
  'business', 'commerce', 'finance', 'markets', 'stocks', 'trading',
  'politics', 'traffic', 'weather', 'noticias', 'podcast', 'podcasts',
])

/** Tags that mark explicitly musical content. */
const MUSIC_TAGS = [
  'music', 'hits', 'hit music', 'pop', 'rock', 'jazz', 'blues', 'soul', 'funk',
  'classic rock', 'electronic', 'techno', 'house', 'trance', 'ambient',
  'lounge', 'chillout', 'chill', 'downtempo', 'classical', 'baroque', 'opera',
  'oldies', 'dances', 'dance', 'hip hop', 'rap', 'rnb', "r'n'b", 'r&b',
  'reggae', 'ska', 'country', 'folk', 'latin', 'salsa', 'bollywood',
  'bhangra', 'k-pop', 'j-pop', 'anime', 'afrobeat', 'afrobeats', 'amapiano',
  'gospel music', 'contemporary christian music', 'top 40', 'charts', 'chr',
  'adult contemporary', 'ac', 'old school', 'slow', 'easy listening',
  '80s', '90s', '70s', '60s', '2000s',
]

const MUSIC_TAG_RE = new RegExp(`(^|\\b)(${MUSIC_TAGS.map(escapeRe).join('|')})(\\b|$)`, 'i')

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Name-level signals — matched as substrings on the sanitized name.
 * Name words that collide with music idioms ('soul', 'house') are
 * only enforced in combination with other signals.
 */
const NON_MUSIC_WORDS = [
  'news', 'noticias', 'nouvelles', 'nachrichten', 'aktuell', 'haber', 'actualité',
  'newsradio', 'information', 'info radio',
  'talk', 'talkradio', 'debate', 'diskussion',
  'sport', 'esports', 'sportsradio', 'football', 'soccer', 'fútbol', 'basketball',
  'baseball', 'cricket', 'athletics', 'telethon',
  'business', 'finance', 'financial', 'econom', 'markets', 'stocks', 'money',
  'politics', 'political', 'campaign',
  'weather', 'traffic',
  'podcast', 'radio podcast',
  'verkehr', 'wetter', 'religion',
]

function tallyNameWords(name: string): number {
  const lower = name.toLowerCase()
  let hits = 0
  for (const w of NON_MUSIC_WORDS) {
    if (lower.includes(w)) hits++
    if (hits >= 2) return hits
  }
  return hits
}

/**
 * True when this station clearly broadcasts non-music content.
 * Tiered honesty: a decisive format tag alone is enough; a name
 * signal alone is not (too many false hits like "Infothank FM").
 */
export function isNonMusicStation(r: {
  name: string
  tags: string[]
  language?: string
}): boolean {
  const name = collapseWhitespace(r.name).toLowerCase()
  if (!name) return false

  const openTags = r.tags.map((t) => t.toLowerCase())
  const musicTags = openTags.filter((t) => MUSIC_TAG_RE.test(t))
  const nonMusicTags = openTags.filter((t) => NON_MUSIC_TAGS.has(t))

  // A tag may be BOTH ('talk' + 'music') — a decisive format tag
  // (business/news/sports/talk) wins even beside 'music'/'hits'; the
  // milder contextual tags (public radio, comedy…) do not.
  const decisive = nonMusicTags.some((t) => DECISIVE_TAGS.has(t))
  if (musicTags.length > 0) {
    if (!decisive && nonMusicTags.length === 0) return false
    if (decisive) return true
    // Mixed mild signal — keep music stations unless the name itself says talk/news
    return tallyNameWords(name) >= 2
  }

  // No music tag anywhere:
  // Decisive format tags win outright — a name like “103.7 FM” must not
  // rescue a station that is tagged business/news/sports.
  if (nonMusicTags.length > 0) return true

  // No tags at all: the name is the only signal we have. One decisive
  // branding word("Sports", "News", "Info") is enough; two softer
  // hits ("Talk"+"Business") also drop. "Brila FM" alone survives —
  // that is the accepted false-negative trade-off.
  if (/\b(info|information|news|sport|sports|talksport|podcast)\b/.test(name)) return true
  return tallyNameWords(name) >= 2
}

/** Filter + rank a mapped station list; used everywhere lists leave the provider. */
export function keepMusicStations(list: { name: string; tags: string[]; language?: string }[]): typeof list {
  return list.filter((s) => !isNonMusicStation(s))
}
