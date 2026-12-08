/* ============================================================
   ZENRADIO-AI · NOW PLAYING (live track metadata)
   Two real mechanisms, tried in order:
     1. ICY metadata read directly from the stream (requires the
        stream to allow the CORS preflight + expose icy-metaint).
     2. Icecast/Shoutcast `status-json.xsl` from the stream's own
        origin, matched to the exact mount.

   Nothing is invented: if neither mechanism can be read, callers
   receive `null` and the UI shows station identity only.
   ============================================================ */

import type { RadioStation } from './types'
import { collapseWhitespace, sleep } from './util'

export interface NowPlayingInfo {
  /** Song title (or full raw title when it cannot be split confidently). */
  title: string
  /** Artist when the title carried one. */
  artist?: string
  /** Raw metadata string as the station published it. */
  raw: string
}

/* ————— Negative cache —————
   CORS refusals are stable facts (24h). Timeouts may be transient (2 min). */

const NEG = new Map<string, { until: number }>()

function negBlocked(key: string): boolean {
  const n = NEG.get(key)
  return !!n && n.until > Date.now()
}

function negSet(key: string, ms: number): void {
  NEG.set(key, { until: Date.now() + ms })
}

function isLikelyCors(err: unknown): boolean {
  return err instanceof TypeError
}

/* ————— Title parsing ————— */

const JUNK = /^(unknown|n\/?a|no title|advert(isement)?s?|spot|jingle|station id|null|-+|\.+)$/i

export function cleanPublishedTitle(raw: string): string {
  return collapseWhitespace(
    raw
      .replace(/^streamtitle\s*[:=]\s*/i, '')
      .replace(/^now playing\s*[:\-–]\s*/i, '')
      .replace(/^playing\s*[:\-–]\s*/i, '')
      .replace(/\s*\[[^\]]{0,18}\]$/g, '')
      .replace(/\s*\(\s*(official|audio|video|lyrics?|hd|hq|4k)\s*\)\s*$/gi, ''),
  )
}

/** Split "Artist - Title" (the ICY convention) only when it is unambiguous. */
export function parseTitle(cleaned: string): NowPlayingInfo {
  const seps = [' - ', ' – ', ' — ', ' | ']
  for (const sep of seps) {
    const idx = cleaned.indexOf(sep)
    if (idx > 1) {
      const left = cleaned.slice(0, idx).trim()
      const right = cleaned.slice(idx + sep.length).trim()
      // Guard: only split when both sides look like names, not sentences
      if (left.length >= 2 && right.length >= 2 && !/[.!?]$/.test(left)) {
        return { title: right, artist: left, raw: cleaned }
      }
    }
  }
  return { title: cleaned, raw: cleaned }
}

function acceptable(info: NowPlayingInfo, stationName: string): boolean {
  const t = info.title
  if (!t || t.length < 2 || t.length > 180) return false
  if (JUNK.test(t)) return false
  if (info.artist && JUNK.test(info.artist)) return false
  if (t.toLowerCase() === stationName.toLowerCase()) return false
  return true
}

/* ————— Mechanism 1: direct ICY read ————— */

async function readIcy(streamUrl: string, timeoutMs = 9000): Promise<NowPlayingInfo | null> {
  const key = `icy:${streamUrl}`
  if (negBlocked(key)) return null

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(streamUrl, {
      headers: { 'Icy-MetaData': '1' },
      signal: ctrl.signal,
      // Don't let a stale cached stream response linger
      cache: 'no-store',
    })
    if (!res.ok || !res.body) {
      negSet(key, 2 * 60 * 1000)
      return null
    }
    const metaintHeader = res.headers.get('icy-metaint')
    const metaint = metaintHeader ? Number(metaintHeader) : NaN
    // Unreadable (not exposed) or implausible → this stream can't be read
    if (!Number.isFinite(metaint) || metaint < 512 || metaint > 1_000_000) {
      negSet(key, 24 * 60 * 60 * 1000)
      void res.body.cancel().catch(() => undefined)
      return null
    }

    const reader = res.body.getReader()
    const result = await readIcyBlock(reader, metaint)
    void reader.cancel().catch(() => undefined)
    if (!result) {
      negSet(key, 5 * 60 * 1000)
      return null
    }
    return result
  } catch (err) {
    negSet(key, isLikelyCors(err) ? 24 * 60 * 60 * 1000 : 2 * 60 * 1000)
    return null
  } finally {
    clearTimeout(timer)
    ctrl.abort()
  }
}

/** Walk the first metadata block of an ICY stream. */
async function readIcyBlock(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  metaint: number,
): Promise<NowPlayingInfo | null> {
  let skip = metaint
  let state: 'audio' | 'len' | 'meta' = 'audio'
  let metaLen = 0
  let metaBytes: number[] = []
  let budget = metaint * 2 + 8192 // never read more than two blocks + slack

  while (budget > 0) {
    const { done, value } = await reader.read()
    if (done || !value) return null
    budget -= value.length
    for (const byte of value) {
      if (state === 'audio') {
        skip--
        if (skip <= 0) state = 'len'
      } else if (state === 'len') {
        metaLen = byte * 16
        if (metaLen === 0) {
          // Empty block: reset and wait for the next interval
          state = 'audio'
          skip = metaint
        } else {
          state = 'meta'
          metaBytes = []
        }
      } else {
        metaBytes.push(byte)
        if (metaBytes.length >= metaLen) {
          const text = new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(metaBytes))
          return parseIcyText(text)
        }
      }
    }
  }
  return null
}

/** Parse `StreamTitle='…';` payloads. */
export function parseIcyText(text: string): NowPlayingInfo | null {
  const m = /streamtitle\s*=\s*'([^']*)'/i.exec(text) ?? /streamtitle\s*=\s*"([^"]*)"/i.exec(text)
  if (!m) return null
  const cleaned = cleanPublishedTitle(m[1])
  if (!cleaned) return null
  return parseTitle(cleaned)
}

/* ————— Mechanism 2: Icecast status-json ————— */

interface IceSource {
  listenurl?: string
  server_name?: string
  title?: string
  yp_currently_playing?: string
}

async function readStatusJson(streamUrl: string, timeoutMs = 7000): Promise<NowPlayingInfo | null> {
  let origin: string
  let mountPath: string
  try {
    const u = new URL(streamUrl)
    origin = u.origin
    mountPath = u.pathname.replace(/\/+$/, '') || '/'
  } catch {
    return null
  }
  const key = `ice:${origin}${mountPath}`
  if (negBlocked(key)) return null

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(`${origin}/status-json.xsl`, { signal: ctrl.signal, cache: 'no-store' })
    if (!res.ok) {
      negSet(key, 24 * 60 * 60 * 1000)
      return null
    }
    const data = (await res.json()) as { icestats?: { source?: IceSource | IceSource[] } }
    const src = data.icestats?.source
    if (!src) {
      negSet(key, 12 * 60 * 60 * 1000)
      return null
    }
    const list = Array.isArray(src) ? src : [src]
    // Match the exact mount; if the server has one source, that's the one.
    const exact = list.find((s) => {
      if (!s.listenurl) return false
      try {
        return new URL(s.listenurl).pathname.replace(/\/+$/, '') === mountPath
      } catch {
        return false
      }
    })
    const chosen = exact ?? (list.length === 1 ? list[0] : undefined)
    if (!chosen) {
      negSet(key, 15 * 60 * 1000)
      return null
    }
    const rawTitle = chosen.title ?? chosen.yp_currently_playing ?? ''
    const cleaned = cleanPublishedTitle(rawTitle)
    if (!cleaned) {
      negSet(key, 90 * 1000) // live but between songs — re-check soon
      return null
    }
    return parseTitle(cleaned)
  } catch (err) {
    negSet(key, isLikelyCors(err) ? 24 * 60 * 60 * 1000 : 2 * 60 * 1000)
    return null
  } finally {
    clearTimeout(timer)
    ctrl.abort()
  }
}

/* ————— Public API ————— */

/** Positive results are held briefly so polling stays cheap. */
const POS = new Map<string, { at: number; info: NowPlayingInfo }>()
const POS_TTL = 25 * 1000

export async function fetchNowPlaying(station: Pick<RadioStation, 'id' | 'name' | 'url' | 'altUrl' | 'hls'>): Promise<NowPlayingInfo | null> {
  if (station.hls) return null // HLS carries no ICY metadata
  const cachedHit = POS.get(station.id)
  if (cachedHit && Date.now() - cachedHit.at < POS_TTL) return cachedHit.info

  const attempts: string[] = [station.url]
  if (station.altUrl && station.altUrl !== station.url) attempts.push(station.altUrl)

  for (const url of attempts) {
    const byIcy = await readIcy(url)
    if (byIcy && acceptable(byIcy, station.name)) return remember(station.id, byIcy)
    if (byIcy) break // got metadata but it reads like junk — don't try other mechanisms

    await sleep(80)
    const byStatus = await readStatusJson(url)
    if (byStatus && acceptable(byStatus, station.name)) return remember(station.id, byStatus)
  }
  return null
}

function remember(id: string, info: NowPlayingInfo): NowPlayingInfo {
  POS.set(id, { at: Date.now(), info })
  return info
}
