/* ============================================================
   ZENRADIO-AI · PROVIDER UTILITIES
   Cross-cutting plumbing for every external data source:
   timeout + retry fetches, a polite request queue (one in flight
   per host, minimum spacing), and a two-tier cache
   (in-memory + localStorage with TTL and negative caching).
   ============================================================ */

const MEM = new Map<string, { t: number; v: unknown }>()
const INFLIGHT = new Map<string, Promise<unknown>>()

const LS_PREFIX = 'zenradio.cache.v1:'

function lsGet<T>(key: string): { t: number; v: T } | null {
  try {
    const raw = localStorage.getItem(LS_PREFIX + key)
    if (!raw) return null
    return JSON.parse(raw) as { t: number; v: T }
  } catch {
    return null
  }
}

function lsSet(key: string, value: { t: number; v: unknown }): void {
  try {
    localStorage.setItem(LS_PREFIX + key, JSON.stringify(value))
  } catch {
    /* quota exceeded — drop silently, memory cache still works */
  }
}

/**
 * Two-tier cached async fetch.
 * - In-memory layer always used within a session.
 * - localStorage layer survives reloads (priority list, aggregates…).
 * - Concurrent callers for the same key share one in-flight promise.
 */
export async function cached<T>(
  key: string,
  ttlMs: number,
  fn: () => Promise<T>,
  opts: { persist?: boolean } = {},
): Promise<T> {
  const now = Date.now()
  const mem = MEM.get(key)
  if (mem && now - mem.t < ttlMs) return mem.v as T

  if (opts.persist) {
    const ls = lsGet<T>(key)
    if (ls && now - ls.t < ttlMs) {
      MEM.set(key, ls)
      return ls.v
    }
  }

  const flight = INFLIGHT.get(key)
  if (flight) return flight as Promise<T>

  const p = fn()
    .then((v) => {
      const entry = { t: Date.now(), v }
      MEM.set(key, entry)
      if (opts.persist) lsSet(key, entry)
      return v
    })
    .finally(() => {
      INFLIGHT.delete(key)
    })

  INFLIGHT.set(key, p)
  return p
}

/** Drop a cached entry (both tiers). */
export function invalidate(key: string): void {
  MEM.delete(key)
  try {
    localStorage.removeItem(LS_PREFIX + key)
  } catch {
    /* ignore */
  }
}

/** Bump in-memory cache maximum age by key prefix (used by "refresh" affordances). */
export function invalidatePrefix(prefix: string): void {
  for (const k of [...MEM.keys()]) if (k.startsWith(prefix)) MEM.delete(k)
}

/* ————— Polite request scheduling ————— */

class QueuedFetch {
  private chain: Promise<unknown> = Promise.resolve()
  private last = 0
  private minGap: number

  constructor(minGapMs: number) {
    this.minGap = minGapMs
  }

  run<T>(fn: () => Promise<T>): Promise<T> {
    const task = this.chain.then(async () => {
      const wait = Math.max(0, this.last + this.minGap - Date.now())
      if (wait > 0) await sleep(wait)
      this.last = Date.now()
      return fn()
    })
    // keep the chain alive regardless of individual failures
    this.chain = task.catch(() => undefined)
    return task as Promise<T>
  }
}

const queues = new Map<string, QueuedFetch>()

/** Serialize + space requests per host so we stay a polite API citizen. */
export function hostQueue(host: string, minGapMs = 220): QueuedFetch {
  let q = queues.get(host)
  if (!q) {
    q = new QueuedFetch(minGapMs)
    queues.set(host, q)
  }
  return q
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

/* ————— Fetch helpers ————— */

export class HttpError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** fetch + abort timeout + retries, returning parsed JSON. */
export async function fetchJson<T>(
  url: string,
  opts: { timeoutMs?: number; retries?: number; headers?: Record<string, string> } = {},
): Promise<T> {
  const timeoutMs = opts.timeoutMs ?? 9000
  const retries = opts.retries ?? 1
  let lastErr: unknown

  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), timeoutMs)
    try {
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: { Accept: 'application/json', ...opts.headers },
      })
      if (!res.ok) throw new HttpError(res.status, `HTTP ${res.status} for ${url}`)
      return (await res.json()) as T
    } catch (err) {
      lastErr = err
      if (attempt < retries) await sleep(300 * (attempt + 1))
    } finally {
      clearTimeout(timer)
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr))
}

/* ————— Text helpers ————— */

export function collapseWhitespace(s: string): string {
  return s.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()
}

/** Normalize for matching: lowercase, strip punctuation/diacritics & feat. noise. */
export function normalizeForMatch(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\((feat|ft|with)[^)]*\)/g, ' ')
    .replace(/\[(feat|ft|with)[^\]]*\]/g, ' ')
    .replace(/\b(feat|ft)\.?\s+.*$/, ' ')
    .replace(/\s*[-–—]\s*(remaster(ed)?|radio edit|live|single version|deluxe).*$/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Cheap similarity in 0..1 (bigram overlap + containment bonus). */
export function similarity(a: string, b: string): number {
  const x = normalizeForMatch(a)
  const y = normalizeForMatch(b)
  if (!x || !y) return 0
  if (x === y) return 1
  if (x.includes(y) || y.includes(x)) return 0.85
  const bigrams = (s: string): Set<string> => {
    const out = new Set<string>()
    for (let i = 0; i < s.length - 1; i++) out.add(s.slice(i, i + 2))
    return out
  }
  const bx = bigrams(x)
  const by = bigrams(y)
  if (bx.size === 0 || by.size === 0) return 0
  let inter = 0
  for (const g of bx) if (by.has(g)) inter++
  return (2 * inter) / (bx.size + by.size)
}

/** Clamp helper. */
export function clampNum(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v))
}
