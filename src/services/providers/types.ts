/* ============================================================
   ZENRADIO-AI · PROVIDER DOMAIN TYPES
   The app talks in these shapes only. Whatever provider supplies
   the data (Radio Browser, iTunes, MusicBrainz, CAA), callers
   never see raw API fields.
   ============================================================ */

/** A real, playable radio station from the global directory. */
export interface RadioStation {
  /** Provider primary id (Radio Browser stationuuid). */
  id: string
  /** Sanitized display name. */
  name: string
  /** Playable stream URL (resolved best candidate). */
  url: string
  /** Alternative stream URL (unresolved `url` when `url_resolved` is used). */
  altUrl?: string
  homepage?: string
  /** Station-provided artwork (favicon / logo), if any. */
  favicon?: string
  country?: string
  countryCode?: string
  /** Region / administrative area as provided (state, prefecture, province…). */
  state?: string
  language?: string
  tags: string[]
  votes: number
  clicks: number
  codec?: string
  bitrate?: number
  /** True when the stream is an HLS playlist (m3u8). */
  hls: boolean
  geo?: { lat: number; lng: number }
}

/** Aggregate: country with station count. */
export interface CountryStat {
  name: string
  code: string
  count: number
}

/** Aggregate: tag (genre / format) with station count. */
export interface TagStat {
  name: string
  count: number
}

/** Aggregate: language with station count. */
export interface LanguageStat {
  name: string
  code: string
  count: number
}

/** Aggregate: region / state within a country. */
export interface RegionStat {
  name: string
  country: string
  countryCode?: string
  count: number
}

export type StationOrder = 'votes' | 'clicks' | 'name' | 'random'

/** Structured search over the global station catalog. */
export interface StationQuery {
  /** Free-text match against station names (server-side substring). */
  text?: string
  /** Exact country code (ISO-3166 alpha-2) — e.g. "JP". */
  countryCode?: string
  /** Exact region/state name. */
  state?: string
  /** ALL of these tags must match (AND). */
  tags?: string[]
  /** ANY of these tags may match (OR) — sent as `tagList` alternatives. */
  anyTags?: string[]
  /** Language name substring — e.g. "hindi". */
  language?: string
  order?: StationOrder
  limit?: number
  offset?: number
  /** Geo search: radius base point + distance in km. */
  geo?: { lat: number; lng: number; distanceKm: number }
}

/** Result page from a station query. */
export interface StationPage {
  stations: RadioStation[]
  /** True when a full page was returned — raise offset for more. */
  hasMore: boolean
  offset: number
}

/* ————— Artwork ————— */

export type ArtworkSource = 'itunes' | 'coverartarchive' | 'musicbrainz'

export interface ArtworkMatch {
  url: string
  source: ArtworkSource
  /** 0..1 confidence score from the matcher. */
  confidence: number
  /** Album / release title when known. */
  album?: string
  /** Release year when known. */
  year?: number
}

export interface TrackIdentity {
  artist: string
  title: string
  album?: string
}

export type ArtworkResult =
  | { status: 'match'; match: ArtworkMatch }
  | { status: 'none' }

/** Interface implemented by radio directory providers. */
export interface RadioProvider {
  search(q: StationQuery): Promise<StationPage>
  byId(id: string): Promise<RadioStation | null>
  top(order: 'votes' | 'clicks', limit: number): Promise<RadioStation[]>
  similar(station: RadioStation, limit: number): Promise<RadioStation[]>
  countries(): Promise<CountryStat[]>
  tags(): Promise<TagStat[]>
  languages(): Promise<LanguageStat[]>
  regions(countryCode: string): Promise<RegionStat[]>
}

/** Interface implemented by artwork providers. */
export interface ArtworkProvider {
  resolve(identity: TrackIdentity): Promise<ArtworkResult>
}
