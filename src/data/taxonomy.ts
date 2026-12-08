/* ============================================================
   ZENRADIO-AI · DISCOVERY TAXONOMY
   Broad discovery categories mapped onto REAL directory tags.
   Every entry names tags that stations actually carry — the
   categories only group them for browsing; raw tags remain
   individually searchable and visible everywhere.
   ============================================================ */

export interface Category {
  id: string
  label: string
  /** Representative directory tag used for the primary query. */
  tag: string
  /** Sibling real tags offered as chips on the category page. */
  siblings: string[]
}

/** Music + culture categories — the widest useful spread. */
export const MUSIC_CATEGORIES: Category[] = [
  { id: 'pop', label: 'Pop', tag: 'pop', siblings: ['top 40', 'hits', 'charts', 'pop rock'] },
  { id: 'rock', label: 'Rock', tag: 'rock', siblings: ['classic rock', 'hard rock', 'indie rock', 'alternative'] },
  { id: 'hiphop', label: 'Hip-Hop & R&B', tag: 'hip hop', siblings: ['rap', 'r&b', 'urban', 'trap'] },
  { id: 'soul', label: 'Soul & Funk', tag: 'soul', siblings: ['funk', 'motown', 'disco', 'groove'] },
  { id: 'jazz', label: 'Jazz', tag: 'jazz', siblings: ['smooth jazz', 'bebop', 'swing', 'acid jazz'] },
  { id: 'blues', label: 'Blues', tag: 'blues', siblings: ['rhythm and blues', 'delta blues'] },
  { id: 'classical', label: 'Classical', tag: 'classical', siblings: ['opera', 'baroque', 'symphonic', 'chamber'] },
  { id: 'electronic', label: 'Electronic', tag: 'electronic', siblings: ['edm', 'electro', 'synth', 'electronica'] },
  { id: 'house', label: 'House', tag: 'house', siblings: ['deep house', 'tech house', 'progressive house', 'club'] },
  { id: 'techno', label: 'Techno & Trance', tag: 'techno', siblings: ['trance', 'hardtechno', 'acid', 'rave'] },
  { id: 'dnb', label: 'Drum & Bass', tag: 'drum and bass', siblings: ['dnb', 'jungle', 'breakbeat', 'dubstep'] },
  { id: 'indie', label: 'Indie & Alternative', tag: 'indie', siblings: ['alternative', 'shoegaze', 'dream pop', 'lo-fi'] },
  { id: 'metal', label: 'Metal', tag: 'metal', siblings: ['heavy metal', 'hardcore', 'death metal', 'punk'] },
  { id: 'country', label: 'Country & Americana', tag: 'country', siblings: ['americana', 'bluegrass', 'folk', 'western'] },
  { id: 'folk', label: 'Folk & World', tag: 'folk', siblings: ['world music', 'traditional', 'ethnic', 'celtic'] },
  { id: 'latin', label: 'Latin', tag: 'latin', siblings: ['salsa', 'bachata', 'reggaeton', 'cumbia'] },
  { id: 'reggae', label: 'Reggae & Caribbean', tag: 'reggae', siblings: ['dancehall', 'ska', 'dub', 'soca'] },
  { id: 'afro', label: 'Afrobeats & African', tag: 'afrobeats', siblings: ['afrobeat', 'amapiano', 'highlife', 'soukous'] },
  { id: 'asian', label: 'Asian Pop', tag: 'k-pop', siblings: ['j-pop', 'city pop', 'c-pop', 'anime'] },
  { id: 'bollywood', label: 'Bollywood & Indian', tag: 'bollywood', siblings: ['hindi', 'bhangra', 'indian classical', 'desi'] },
  { id: 'ambient', label: 'Ambient & Chill', tag: 'ambient', siblings: ['chillout', 'lounge', 'downtempo', 'new age'] },
  { id: 'oldies', label: 'Oldies & Decades', tag: 'oldies', siblings: ['80s', '90s', '60s', '70s'] },
  { id: 'gospel', label: 'Gospel & Spiritual', tag: 'gospel', siblings: ['christian', 'worship', 'spiritual'] },
  { id: 'easy', label: 'Easy Listening', tag: 'easy listening', siblings: ['soft', 'romantic', 'adult contemporary', 'love songs'] },
]

export const ALL_CATEGORIES = [...MUSIC_CATEGORIES]

/** Starter languages for the discovery rail (all real directory languages). */
export const FEATURED_LANGUAGES = [
  'english', 'spanish', 'german', 'french', 'italian', 'portuguese', 'russian',
  'arabic', 'hindi', 'japanese', 'korean', 'chinese', 'turkish', 'polish',
  'dutch', 'greek', 'swedish', 'thai', 'indonesian', 'vietnamese', 'hebrew', 'urdu',
]

/** Starter countries for the discovery rail (codes are ISO-3166 alpha-2). */
export const FEATURED_COUNTRIES: { code: string; name: string }[] = [
  { code: 'IN', name: 'India' }, { code: 'JP', name: 'Japan' }, { code: 'KR', name: 'South Korea' },
  { code: 'GB', name: 'United Kingdom' }, { code: 'US', name: 'United States' }, { code: 'DE', name: 'Germany' },
  { code: 'FR', name: 'France' }, { code: 'BR', name: 'Brazil' }, { code: 'MX', name: 'Mexico' },
  { code: 'IT', name: 'Italy' }, { code: 'ES', name: 'Spain' }, { code: 'NG', name: 'Nigeria' },
  { code: 'ZA', name: 'South Africa' }, { code: 'AU', name: 'Australia' }, { code: 'CA', name: 'Canada' },
  { code: 'NL', name: 'Netherlands' }, { code: 'TH', name: 'Thailand' }, { code: 'ID', name: 'Indonesia' },
  { code: 'AR', name: 'Argentina' }, { code: 'TR', name: 'Turkey' }, { code: 'EG', name: 'Egypt' },
  { code: 'SA', name: 'Saudi Arabia' }, { code: 'AE', name: 'United Arab Emirates' }, { code: 'PL', name: 'Poland' },
]

/** Normalize a free-text token to a category, when it names one. */
export function categoryForToken(token: string): Category | undefined {
  const t = token.toLowerCase().trim()
  if (!t) return undefined
  return ALL_CATEGORIES.find(
    (c) =>
      c.id === t ||
      c.label.toLowerCase() === t ||
      c.tag === t ||
      c.siblings.some((s) => s === t),
  )
}

/** Every real tag mentioned anywhere in the taxonomy (for AI parsing). */
export function allKnownTags(): string[] {
  const out = new Set<string>()
  for (const c of ALL_CATEGORIES) {
    out.add(c.tag)
    for (const s of c.siblings) out.add(s)
  }
  return [...out]
}
