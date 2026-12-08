/* ============================================================
   ZENRADIO-AI · ARTWORK PROVIDER
   Resolves the REAL cover art for an identified track.

   Pipeline (first trustworthy hit wins):
     1. iTunes Search API  — exact song match, validated by artist
        + title similarity (a wrong cover is worse than none).
     2. MusicBrainz recording search → Cover Art Archive front art.

   Every result — including honest "no match" — is cached so the
   UI never re-requests the same lookup.
   ============================================================ */

import type { ArtworkMatch, ArtworkProvider, ArtworkResult, TrackIdentity } from './types'
import { cached, fetchJson, hostQueue, normalizeForMatch, similarity } from './util'

const POSITIVE_TTL = 30 * 24 * 60 * 60 * 1000
const NEGATIVE_TTL = 3 * 24 * 60 * 60 * 1000

/** Similarity floors that a candidate must clear to be trusted. */
const MIN_ARTIST_SIM = 0.55
const MIN_TITLE_SIM = 0.62
const MIN_SCORE = 0.72
const MIN_MB_SCORE = 0.78

interface ItunesSong {
  wrapperType?: string
  kind?: string
  artistName?: string
  trackName?: string
  collectionName?: string
  artworkUrl100?: string
  releaseDate?: string
  trackId?: number
}

/** Upgrade an iTunes artwork URL from 100px to a crisp 600px. */
function upscaleArtwork(url: string): string {
  return url.replace(/\/\d+x\d+(bb|sr)?\.(jpg|png)/, '/600x600bb.$2')
}

function yearOf(date: string | undefined): number | undefined {
  if (!date) return undefined
  const y = Number(date.slice(0, 4))
  return Number.isFinite(y) && y > 1900 ? y : undefined
}

function scoreCandidate(identity: TrackIdentity, c: { artist: string; title: string; album?: string }): number {
  const artistSim = similarity(identity.artist, c.artist)
  const titleSim = similarity(identity.title, c.title)
  if (artistSim < MIN_ARTIST_SIM || titleSim < MIN_TITLE_SIM) return 0
  let score = 0.45 * artistSim + 0.45 * titleSim
  if (identity.album && c.album) {
    const albumSim = similarity(identity.album, c.album)
    if (albumSim > 0.7) score += 0.1
  }
  // Prefer the canonical release over remixes/live cuts unless the query asks for one
  if (/\b(remix|live|version|edit|instrumental|karaoke)\b/i.test(c.title) &&
      !/\b(remix|live|version|edit|instrumental|karaoke)\b/i.test(identity.title)) {
    score -= 0.07
  }
  if (/remaster/i.test(c.title) && !/remaster/i.test(identity.title)) score -= 0.03
  return Math.min(1, Math.max(0, score))
}

async function resolveViaItunes(identity: TrackIdentity): Promise<ArtworkMatch | null> {
  const term = `${identity.artist} ${identity.title}`.slice(0, 160)
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=12`
  const data = await cached(`itunes:search:${normalizeForMatch(term)}`, 7 * 24 * 60 * 60 * 1000, () =>
    fetchJson<{ results?: ItunesSong[] }>(url, { timeoutMs: 8000 }),
  )
  const results = (data.results ?? []).filter((r) => r.kind === 'song' || r.wrapperType === 'track')

  let best: { score: number; song: ItunesSong } | null = null
  for (const r of results) {
    if (!r.artistName || !r.trackName || !r.artworkUrl100) continue
    const score = scoreCandidate(identity, {
      artist: r.artistName,
      title: r.trackName,
      album: r.collectionName,
    })
    if (score >= MIN_SCORE && (!best || score > best.score)) best = { score, song: r }
  }
  if (!best) return null

  const match: ArtworkMatch = {
    url: upscaleArtwork(best.song.artworkUrl100!),
    source: 'itunes',
    confidence: Math.round(best.score * 100) / 100,
  }
  if (best.song.collectionName) match.album = best.song.collectionName
  const year = yearOf(best.song.releaseDate)
  if (year) match.year = year
  return match
}

interface MbRecording {
  id?: string
  title?: string
  score?: number
  'artist-credit'?: { name?: string }[]
  releases?: { id?: string; title?: string; date?: string; 'primary-type'?: string; status?: string }[]
}

/** MusicBrainz rate limit: ~1 request/second, serialized on their host queue. */
async function resolveViaMusicBrainz(identity: TrackIdentity): Promise<ArtworkMatch | null> {
  const query = `recording:"${identity.title.replace(/"/g, '')}" AND artist:"${identity.artist.replace(/"/g, '')}"`
  const url = `https://musicbrainz.org/ws/2/recording?query=${encodeURIComponent(query)}&fmt=json&limit=5`
  const data = await hostQueue('musicbrainz.org', 1150).run(() =>
    cached(`mb:rec:${normalizeForMatch(identity.artist + ' ' + identity.title)}`, 30 * 24 * 60 * 60 * 1000, () =>
      fetchJson<{ recordings?: MbRecording[] }>(url, { timeoutMs: 9000 }),
    ),
  )
  const recordings = data.recordings ?? []

  let best: { score: number; rec: MbRecording } | null = null
  for (const rec of recordings) {
    const artist = rec['artist-credit']?.[0]?.name ?? ''
    if (!rec.title || !artist) continue
    const score = scoreCandidate(identity, { artist, title: rec.title })
    if (score >= MIN_MB_SCORE && (!best || score > best.score)) best = { score, rec }
  }
  if (!best) return null

  const releases = best.rec.releases ?? []
  // Prefer an official album release; fall back to whatever exists
  const ranked = [...releases].sort((a, b) => rankRelease(b) - rankRelease(a))
  for (const rel of ranked.slice(0, 3)) {
    if (!rel.id) continue
    const front = await coverArtExists(rel.id)
    if (front) {
      const match: ArtworkMatch = {
        url: front,
        source: 'coverartarchive',
        confidence: Math.round(best.score * 100) / 100,
      }
      if (rel.title) match.album = rel.title
      const year = yearOf(rel.date)
      if (year) match.year = year
      return match
    }
  }
  return null
}

function rankRelease(rel: { 'primary-type'?: string; status?: string; date?: string }): number {
  let s = 0
  if (rel['primary-type'] === 'Album') s += 3
  else if (rel['primary-type'] === 'Single' || rel['primary-type'] === 'EP') s += 2
  if (rel.status === 'Official') s += 2
  if (rel.date) s += 1
  return s
}

/** HEAD-check the Cover Art Archive so we never surface a dead image. */
async function coverArtExists(releaseId: string): Promise<string | null> {
  const url = `https://coverartarchive.org/release/${releaseId}/front-250`
  try {
    return await cached(`caa:head:${releaseId}`, POSITIVE_TTL, async () => {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 6000)
      try {
        const res = await hostQueue('coverartarchive.org').run(() =>
          fetch(url, { method: 'HEAD', signal: ctrl.signal }),
        )
        return res.ok ? url : null
      } finally {
        clearTimeout(timer)
      }
    })
  } catch {
    return null
  }
}

/* ————— Resolution cache
   Positive matches live 30 days, honest misses 3 days. Both tiers
   (memory + localStorage) so reloads never re-ask for what we know. */

interface ArtCacheEntry {
  t: number
  v: ArtworkMatch | null
}

const ART_MEM = new Map<string, ArtCacheEntry>()
const ART_INFLIGHT = new Map<string, Promise<ArtworkResult>>()
const ART_LS_KEY = 'zenradio.artwork.v1'

function artKey(identity: TrackIdentity): string {
  return `${normalizeForMatch(identity.artist)}|${normalizeForMatch(identity.title)}|${normalizeForMatch(identity.album ?? '')}`
}

function artLsRead(key: string): ArtCacheEntry | null {
  try {
    const raw = localStorage.getItem(ART_LS_KEY)
    if (!raw) return null
    const all = JSON.parse(raw) as Record<string, ArtCacheEntry>
    return all[key] ?? null
  } catch {
    return null
  }
}

function artLsWrite(key: string, entry: ArtCacheEntry): void {
  try {
    const raw = localStorage.getItem(ART_LS_KEY)
    const all = raw ? (JSON.parse(raw) as Record<string, ArtCacheEntry>) : {}
    all[key] = entry
    // Keep the store bounded (drop oldest 25% when over 600 entries)
    const keys = Object.keys(all)
    if (keys.length > 600) {
      keys
        .sort((a, b) => all[a].t - all[b].t)
        .slice(0, Math.floor(keys.length * 0.25))
        .forEach((k) => delete all[k])
    }
    localStorage.setItem(ART_LS_KEY, JSON.stringify(all))
  } catch {
    /* quota — memory tier still works */
  }
}

async function resolveUncached(identity: TrackIdentity): Promise<ArtworkMatch | null> {
  const itunes = await resolveViaItunes(identity).catch(() => null)
  if (itunes) return itunes
  return resolveViaMusicBrainz(identity).catch(() => null)
}

export const artworkProvider: ArtworkProvider = {
  async resolve(identity) {
    const artist = identity.artist.trim()
    const title = identity.title.trim()
    if (artist.length < 2 || title.length < 2) return { status: 'none' }

    const key = artKey({ ...identity, artist, title })
    const now = Date.now()

    // Memory → localStorage → resolve
    const mem = ART_MEM.get(key)
    const hit = mem ?? artLsRead(key)
    if (hit) {
      const ttl = hit.v ? POSITIVE_TTL : NEGATIVE_TTL
      if (now - hit.t < ttl) {
        ART_MEM.set(key, hit)
        return hit.v ? { status: 'match', match: hit.v } : { status: 'none' }
      }
    }

    let flight = ART_INFLIGHT.get(key)
    if (!flight) {
      flight = resolveUncached({ ...identity, artist, title })
        .then((match) => {
          const entry: ArtCacheEntry = { t: Date.now(), v: match }
          ART_MEM.set(key, entry)
          artLsWrite(key, entry)
          return match ? ({ status: 'match', match } as ArtworkResult) : ({ status: 'none' } as ArtworkResult)
        })
        .catch(() => ({ status: 'none' }) as ArtworkResult)
        .finally(() => ART_INFLIGHT.delete(key))
      ART_INFLIGHT.set(key, flight)
    }
    return flight
  },
}
