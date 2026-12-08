import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Palette } from '../../lib/types'
import type { RadioStation } from '../../services/providers/types'

/* ============================================================
   ZENRADIO-AI · STATION LOGO
   The station's own branding, rendered inside a tinted glass tile.

   Coverage comes from a real candidate chain (never a fabricated
   logo):
     1. the station-supplied favicon / logo URL
     2. a public favicon service for the station's own homepage
        domain — real branding for stations whose CDN blocks
        hotlinking or serves artwork with a non-image content type
     3. an honest monogram, always painted underneath so the tile
        is never blank and never shimmering forever
   A favicon that loads but is junk (tracking pixel) or hopelessly
   low-res is upgraded to the next candidate.
   ============================================================ */

interface StationLogoProps {
  station: Pick<RadioStation, 'name' | 'favicon' | 'homepage' | 'countryCode' | 'tags' | 'id'>
  palette?: Palette
  size?: number | string
  radius?: number
  className?: string
  /** Show a live badge in the corner. */
  live?: boolean
  eager?: boolean
}

const FALLBACK_TINTS: Palette[] = [
  { primary: [196, 168, 128], secondary: [220, 200, 172], deep: [58, 50, 42], angle: 140 },
  { primary: [148, 168, 196], secondary: [186, 202, 224], deep: [44, 52, 66], angle: 160 },
  { primary: [168, 150, 196], secondary: [204, 190, 224], deep: [50, 44, 66], angle: 130 },
  { primary: [140, 186, 168], secondary: [188, 216, 202], deep: [40, 58, 52], angle: 170 },
]

function hashStr(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Deterministic, honest tint for a station without artwork (never a fake logo). */
export function stationTint(seed: string): Palette {
  return FALLBACK_TINTS[hashStr(seed) % FALLBACK_TINTS.length]
}

function initials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0 && !/^(fm|am|hd|radio|the|of|and)$/i.test(w))
  const source = words.length > 0 ? words : name.split(/\s+/)
  return source
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
    .slice(0, 2) || '·'
}

/** Hostname of a station homepage — the key a favicon service needs. */
function hostOf(url?: string): string | null {
  if (!url) return null
  try {
    const host = new URL(url).hostname.replace(/^www\./i, '')
    // A bare IP or a localhost entry has no useful public favicon
    if (!host || /^\d+\.\d+\.\d+\.\d+$/.test(host) || /^(localhost|127\.)/i.test(host)) return null
    return host
  } catch {
    return null
  }
}

function isHttpUrl(v?: string): v is string {
  return !!v && /^https?:\/\//i.test(v.trim())
}

/**
 * Ordered list of *real* artwork URLs to try for a station.
 * Exported so other surfaces can reason about coverage if needed.
 */
export function stationLogoCandidates(
  station: Pick<RadioStation, 'favicon' | 'homepage'>,
): string[] {
  const out: string[] = []
  const fav = station.favicon?.trim()
  // Mixed content: an http favicon would be blocked on an https build.
  const pageHttps = typeof location !== 'undefined' && location.protocol === 'https:'
  if (isHttpUrl(fav) && !(pageHttps && fav.startsWith('http://'))) out.push(fav)

  const host = hostOf(station.homepage)
  if (host) {
    const enc = encodeURIComponent(host)
    out.push(`https://www.google.com/s2/favicons?domain=${enc}&sz=128`)
    out.push(`https://icons.duckduckgo.com/ip3/${enc}.ico`)
  }
  return [...new Set(out)]
}

const EMPTY_STATION = { name: '', favicon: undefined, homepage: undefined, countryCode: undefined, tags: [], id: '' }

/* Session memos. A station whose artwork resolved (or definitively failed)
   should never re-probe on the next page visit, and a URL that 404s or is
   blocked once is not worth asking for again. */
const resolvedArt = new Map<string, string | null>()
const failedUrls = new Set<string>()

function nextCandidate(list: string[], from: number): number {
  for (let i = from; i < list.length; i++) {
    if (!failedUrls.has(list[i])) return i
  }
  return list.length
}

function StationLogoBase({ station, palette, size = '100%', radius = 14, className, live, eager }: StationLogoProps) {
  const candidates = useMemo(
    () => stationLogoCandidates(station ?? EMPTY_STATION),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [station?.id, station?.favicon, station?.homepage],
  )

  const identity = `${station?.id ?? ''}|${station?.favicon ?? ''}|${station?.homepage ?? ''}`

  /** Where to start for this station: its known-good URL, or the monogram. */
  const startAt = (() => {
    const known = resolvedArt.get(identity)
    if (known === null) return candidates.length
    if (typeof known === 'string') {
      const i = candidates.indexOf(known)
      if (i >= 0) return i
    }
    return nextCandidate(candidates, 0)
  })()

  const [attempt, setAttempt] = useState(startAt)
  const [ready, setReady] = useState(false)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const identityRef = useRef(identity)

  // Only reset when the *station* changes. Resetting on first mount is what
  // used to strand a cached image: it finished loading before the effect ran,
  // the effect cleared `ready`, and no second load event ever arrived.
  useEffect(() => {
    if (identityRef.current === identity) return
    identityRef.current = identity
    setAttempt(startAt)
    setReady(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identity])

  const src = attempt < candidates.length ? candidates[attempt] : undefined
  const hasMore = attempt < candidates.length - 1

  const advance = () => {
    if (src) failedUrls.add(src)
    const next = nextCandidate(candidates, attempt + 1)
    if (next >= candidates.length) {
      // No real artwork to be had — remember it and show the monogram.
      resolvedArt.set(identity, null)
      setReady(false)
    }
    setAttempt(next)
  }

  /** Judge a finished (or cache-completed) image: accept, or try the next. */
  const settle = (el: HTMLImageElement | null) => {
    if (!el || !el.complete || el.naturalWidth === 0) return
    const w = el.naturalWidth
    // A tracking pixel is not branding; a real-but-tiny icon — mushy at tile
    // scale — is worth upgrading to a crisper service icon when available.
    if (w < 48 && hasMore) {
      advance()
      return
    }
    if (src) resolvedArt.set(identity, src)
    setReady(true)
  }

  // Cached artwork can complete before any load event is observed.
  useEffect(() => {
    settle(imgRef.current)
  })

  const tint = palette ?? stationTint(station?.id || station?.name || 'station')
  const [r, g, b] = tint.primary
  const [r3, g3, b3] = tint.deep

  return (
    <div
      className={`station-logo ${className ?? ''}`}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        background: `
          radial-gradient(120% 110% at 20% 8%, rgba(${r},${g},${b},0.32) 0%, rgba(${r3},${g3},${b3},0.55) 62%, rgba(${Math.round(r3 * 0.55)},${Math.round(g3 * 0.55)},${Math.round(b3 * 0.55)},0.9) 100%),
          linear-gradient(160deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.02) 38%, rgba(0,0,0,0.18) 100%)
        `,
      }}
    >
      {/* Honest placeholder, always painted underneath. */}
      <span className="station-logo-monogram" aria-hidden>
        {initials(station?.name ?? '')}
      </span>
      {src && (
        <img
          key={src}
          ref={imgRef}
          className={`station-logo-img ${ready ? 'is-ready' : ''}`}
          src={src}
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={(e) => settle(e.currentTarget)}
          onError={() => {
            setReady(false)
            advance()
          }}
        />
      )}
      <span className="station-logo-gloss" aria-hidden />
      {live && (
        <span className="station-logo-live" aria-label="Live">
          <i />
        </span>
      )}
    </div>
  )
}

export const StationLogo = memo(StationLogoBase)

/** Real album/track artwork with blur-up loading and an optional fallback. */
export const CoverArtImage = memo(function CoverArtImage({
  src,
  className,
  eager,
  fallback,
}: {
  src: string
  className?: string
  eager?: boolean
  /** Rendered instead of a hole when the artwork URL fails. */
  fallback?: ReactNode
}) {
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    setLoaded(false)
    setFailed(false)
  }, [src])
  if (failed) return <>{fallback ?? null}</>
  return (
    <img
      className={`cover-art-img ${loaded ? 'is-loaded' : ''} ${className ?? ''}`}
      src={src}
      alt=""
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
    />
  )
})
