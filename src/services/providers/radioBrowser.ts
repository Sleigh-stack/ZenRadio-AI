/* ============================================================
   ZENRADIO-AI · RADIO BROWSER PROVIDER
   A real interface to the world's radio: the community-driven
   radio-browser.info directory (30k+ stations, 240+ countries).
   Mirrors are discovered and rotated; every response is
   validated + sanitized into our own RadioStation domain model.
   ============================================================ */

import type {
  CountryStat,
  LanguageStat,
  RadioProvider,
  RadioStation,
  RegionStat,
  StationPage,
  StationQuery,
  TagStat,
} from './types'
import { cached, clampNum, collapseWhitespace, fetchJson, hostQueue, sleep } from './util'
import { keepMusicStations } from './stationFilter'

/** Known public mirrors; the API's own /json/servers listing is preferred. */
const SEED_MIRRORS = [
  'https://de1.api.radio-browser.info',
  'https://de2.api.radio-browser.info',
  'https://fi1.api.radio-browser.info',
  'https://nl1.api.radio-browser.info',
  'https://all.api.radio-browser.info',
]

const UA_HEADERS = { 'User-Agent': 'ZenRadioAI/2.0 (+https://zenradio.local)' }

let mirrorCursor = 0
let healthyMirror: string | null = null

async function discoverMirrors(): Promise<string[]> {
  return cached(
    'rb:servers',
    60 * 60 * 1000,
    async () => {
      for (const seed of SEED_MIRRORS) {
        try {
          const list = await fetchJson<{ name: string }[]>(`${seed}/json/servers`, {
            timeoutMs: 6000,
            headers: UA_HEADERS,
          })
          const hosts = list
            .map((s) => `https://${s.name}`)
            .filter((h) => /^https:\/\/[\w.-]+$/.test(h))
          if (hosts.length > 0) return shuffle(hosts)
        } catch {
          continue
        }
      }
      return [...SEED_MIRRORS]
    },
    { persist: true },
  )
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function mirrorOrder(): string[] {
  if (healthyMirror) return [healthyMirror, ...SEED_MIRRORS.filter((m) => m !== healthyMirror)]
  const ordered = [...SEED_MIRRORS]
  return ordered.slice(mirrorCursor).concat(ordered.slice(0, mirrorCursor))
}

/**
 * Fetch from the directory with mirror rotation. Tries the sticky
 * healthy mirror first, then walks the rest on network failure.
 */
async function rbFetch<T>(path: string, timeoutMs = 9000): Promise<T> {
  const mirrors = await discoverMirrors()
  const order = healthyMirror
    ? [healthyMirror, ...mirrors.filter((m) => m !== healthyMirror)]
    : mirrors.length > 0
      ? mirrors
      : mirrorOrder()

  let lastErr: unknown
  for (const host of order.slice(0, 4)) {
    try {
      const data = await hostQueue(host).run(() =>
        fetchJson<T>(host + path, { timeoutMs, headers: UA_HEADERS }),
      )
      healthyMirror = host
      return data
    } catch (err) {
      lastErr = err
      mirrorCursor = (mirrorCursor + 1) % Math.max(1, mirrors.length)
      await sleep(120)
    }
  }
  healthyMirror = null
  throw lastErr instanceof Error ? lastErr : new Error('Radio directory unreachable')
}

/* ————— Raw → domain mapping ————— */

interface RawStation {
  stationuuid?: string
  name?: string
  url?: string
  url_resolved?: string
  homepage?: string
  favicon?: string
  country?: string
  countrycode?: string
  state?: string
  language?: string
  languagecodes?: string
  tags?: string
  votes?: number
  clickcount?: number
  codec?: string
  bitrate?: number
  hls?: number
  geo_lat?: number | null
  geo_long?: number | null
  lastcheckok?: number
}

function httpUrl(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined
  const s = v.trim()
  return /^https?:\/\//i.test(s) ? s : undefined
}

/** Sanitize one raw station; null when it cannot be played or shown honestly. */
export function mapStation(r: RawStation): RadioStation | null {
  const id = typeof r.stationuuid === 'string' ? r.stationuuid : ''
  const name = collapseWhitespace(r.name ?? '')
  const resolved = httpUrl(r.url_resolved)
  const raw = httpUrl(r.url)
  const url = resolved ?? raw
  if (!id || !name || !url) return null
  // Reject obvious non-radio placeholder entries
  if (/^(test|unknown|unnamed)$/i.test(name)) return null

  const tags = (r.tags ?? '')
    .split(',')
    .map((t) => collapseWhitespace(t).toLowerCase())
    .filter((t) => t.length > 1 && t.length < 40)
    .slice(0, 12)

  const lat = typeof r.geo_lat === 'number' && isFinite(r.geo_lat) ? r.geo_lat : undefined
  const lng = typeof r.geo_long === 'number' && isFinite(r.geo_long) ? r.geo_long : undefined

  const station: RadioStation = {
    id,
    name,
    url,
    tags,
    votes: typeof r.votes === 'number' ? r.votes : 0,
    clicks: typeof r.clickcount === 'number' ? r.clickcount : 0,
    hls: r.hls === 1 || /\.m3u8(\?|$)/i.test(url),
  }
  if (resolved && raw && resolved !== raw) station.altUrl = raw
  const homepage = httpUrl(r.homepage)
  if (homepage) station.homepage = homepage
  const favicon = httpUrl(r.favicon)
  if (favicon) station.favicon = favicon
  const country = collapseWhitespace(r.country ?? '')
  if (country) station.country = country
  const cc = collapseWhitespace(r.countrycode ?? '').toUpperCase()
  if (/^[A-Z]{2}$/.test(cc)) station.countryCode = cc
  const state = collapseWhitespace(r.state ?? '')
  if (state) station.state = state
  const language = collapseWhitespace(r.language ?? '').split(',')[0]?.trim()
  if (language) station.language = language
  const codec = collapseWhitespace(r.codec ?? '').toUpperCase()
  if (codec && codec !== 'UNKNOWN') station.codec = codec
  if (typeof r.bitrate === 'number' && r.bitrate > 0) station.bitrate = r.bitrate
  if (lat !== undefined && lng !== undefined && !(lat === 0 && lng === 0)) station.geo = { lat, lng }
  return station
}

function mapStations(raw: RawStation[]): RadioStation[] {
  const out: RadioStation[] = []
  const seen = new Set<string>()
  for (const r of raw) {
    const s = mapStation(r)
    if (!s) continue
    const key = s.id
    if (seen.has(key)) continue
    seen.add(key)
    out.push(s)
  }
  // ZenRadio is a music experience — news/sport/talk never leave the provider.
  return keepMusicStations(out) as RadioStation[]
}

/* ————— Query building ————— */

function buildSearchParams(q: StationQuery): string {
  const p = new URLSearchParams()
  p.set('hidebroken', 'true')
  const limit = clampNum(q.limit ?? 30, 1, 200)
  p.set('limit', String(limit))
  p.set('offset', String(Math.max(0, q.offset ?? 0)))

  if (q.text) p.set('name', q.text)
  if (q.countryCode) p.set('countrycode', q.countryCode.toUpperCase())
  if (q.state) p.set('state', q.state)
  if (q.language) p.set('language', q.language)
  if (q.tags && q.tags.length > 0) p.set('tagList', q.tags.join(','))
  if (q.anyTags && q.anyTags.length > 0) {
    // Directory supports a single `tag` param for OR-ish breadth; use the best one.
    p.set('tag', q.anyTags[0])
  }

  if (q.geo) {
    p.set('geo_lat', String(q.geo.lat))
    p.set('geo_long', String(q.geo.lng))
    p.set('geo_distance', String(q.geo.distanceKm))
    p.delete('hidebroken')
  }

  const orderMap: Record<string, string> = { votes: 'votes', clicks: 'clickcount', name: 'name', random: 'random' }
  p.set('order', orderMap[q.order ?? 'votes'] ?? 'votes')
  p.set('reverse', q.order === 'name' ? 'false' : 'true')
  return p.toString()
}

/* ————— Provider ————— */

export const radioBrowser: RadioProvider = {
  async search(q) {
    const limit = clampNum(q.limit ?? 30, 1, 200)
    const offset = Math.max(0, q.offset ?? 0)
    const params = buildSearchParams({ ...q, limit, offset })
    const key = `rb:search:${params}`
    const raw = await cached(key, 60 * 1000, () => rbFetch<RawStation[]>(`/json/stations/search?${params}`))
    const stations = mapStations(raw ?? [])
    return { stations, hasMore: stations.length >= limit, offset } satisfies StationPage
  },

  async byId(id) {
    if (!/^[\w-]{8,}$/.test(id)) return null
    const raw = await cached(`rb:byid:${id}`, 10 * 60 * 1000, () =>
      rbFetch<RawStation[]>(`/json/stations/byuuid/${encodeURIComponent(id)}`),
    )
    const list = mapStations(raw ?? [])
    return list[0] ?? null
  },

  async top(order, limit) {
    const n = clampNum(limit, 1, 200)
    const path = order === 'votes' ? `/json/stations/topvote/${n}` : `/json/stations/topclick/${n}`
    const raw = await cached(`rb:top:${order}:${n}`, 10 * 60 * 1000, () =>
      rbFetch<RawStation[]>(`${path}?hidebroken=true`),
    )
    return mapStations(raw ?? []).slice(0, n)
  },

  async similar(station, limit) {
    const tag = station.tags[0]
    const gathered: RadioStation[] = []
    const seen = new Set<string>([station.id])
    const collect = (list: RadioStation[]) => {
      for (const s of list) {
        if (seen.has(s.id)) continue
        seen.add(s.id)
        gathered.push(s)
      }
    }

    if (tag && station.countryCode) {
      const page = await this.search({ tags: [tag], countryCode: station.countryCode, limit: limit + 6, order: 'votes' })
      collect(page.stations)
    }
    if (gathered.length < limit && tag) {
      const page = await this.search({ tags: [tag], limit: limit + 6, order: 'votes' })
      collect(page.stations)
    }
    if (gathered.length < limit && station.countryCode) {
      const page = await this.search({ countryCode: station.countryCode, limit: limit + 6, order: 'votes' })
      collect(page.stations)
    }
    return gathered.slice(0, limit)
  },

  async countries() {
    const raw = await cached(
      'rb:countries',
      24 * 60 * 60 * 1000,
      () => rbFetch<{ name: string; iso_3166_1: string; stationcount: number }[]>('/json/countries'),
      { persist: true },
    )
    return (raw ?? [])
      .filter((c) => c && typeof c.name === 'string' && /^[A-Za-z]{2}$/.test(c.iso_3166_1 ?? ''))
      .map((c) => ({ name: collapseWhitespace(c.name), code: c.iso_3166_1.toUpperCase(), count: c.stationcount ?? 0 }))
      .filter((c) => c.count > 0)
      .sort((a, b) => b.count - a.count) satisfies CountryStat[]
  },

  async tags() {
    const raw = await cached(
      'rb:tags',
      24 * 60 * 60 * 1000,
      () => rbFetch<{ name: string; stationcount: number }[]>('/json/tags?hidebroken=true'),
      { persist: true },
    )
    return (raw ?? [])
      .filter((t) => t && typeof t.name === 'string')
      .map((t) => ({ name: collapseWhitespace(t.name).toLowerCase(), count: t.stationcount ?? 0 }))
      .filter((t) => t.name.length > 1 && t.count > 0)
      .sort((a, b) => b.count - a.count) satisfies TagStat[]
  },

  async languages() {
    const raw = await cached(
      'rb:languages',
      24 * 60 * 60 * 1000,
      () => rbFetch<{ name: string; iso_639: string; stationcount: number }[]>('/json/languages?hidebroken=true'),
      { persist: true },
    )
    return (raw ?? [])
      .filter((l) => l && typeof l.name === 'string')
      .map((l) => ({
        name: collapseWhitespace(l.name),
        code: typeof l.iso_639 === 'string' ? l.iso_639 : '',
        count: l.stationcount ?? 0,
      }))
      .filter((l) => l.name.length > 1 && l.count > 0)
      .sort((a, b) => b.count - a.count) satisfies LanguageStat[]
  },

  async regions(countryCode) {
    // The directory's /json/states endpoint is a global name filter, not a
    // per-country listing — so regions are aggregated honestly from a live
    // sample of the country's own stations.
    const cc = countryCode.toUpperCase()
    return cached(
      `rb:regions:${cc}`,
      6 * 60 * 60 * 1000,
      async () => {
        const page = await radioBrowser.search({ countryCode: cc, limit: 300, order: 'votes' })
        const counts = new Map<string, number>()
        for (const s of page.stations) {
          const region = cleanRegion(s.state)
          if (region) counts.set(region, (counts.get(region) ?? 0) + 1)
        }
        const countryName = page.stations[0]?.country ?? ''
        return [...counts.entries()]
          .map(([name, count]) => ({ name, country: countryName, countryCode: cc, count }))
          .filter((r) => r.count >= 2)
          .sort((a, b) => b.count - a.count) satisfies RegionStat[]
      },
      { persist: true },
    )
  },
}

/** Reject placeholder / junk region labels the directory sometimes contains. */
export function cleanRegion(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  const s = collapseWhitespace(raw)
  if (s.length < 3 || s.length > 56) return undefined
  if (/[—#]|QA|test|please choose|optiom|^[-–]|\d{3,}/i.test(s)) return undefined
  if (/^[\W\d]+$/.test(s)) return undefined
  return s
}

/** Aggregate the top tags inside a country from a live sample of its stations. */
export async function countryTopTags(countryCode: string, sampleSize = 220): Promise<TagStat[]> {
  const cc = countryCode.toUpperCase()
  return cached(`rb:countrytags:${cc}:${sampleSize}`, 6 * 60 * 60 * 1000, async () => {
    const page = await radioBrowser.search({ countryCode: cc, limit: sampleSize, order: 'votes' })
    const counts = new Map<string, number>()
    for (const s of page.stations) {
      for (const t of s.tags) counts.set(t, (counts.get(t) ?? 0) + 1)
    }
    return [...counts.entries()]
      .map(([name, count]) => ({ name, count }))
      .filter((t) => t.count >= 2)
      .sort((a, b) => b.count - a.count) satisfies TagStat[]
  }, { persist: true })
}
