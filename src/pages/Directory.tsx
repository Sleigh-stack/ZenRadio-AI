import { useMemo } from 'react'
import { WordReveal } from '../components/ui/TextReveal'
import { StationCard, StationGridSkeleton } from '../components/ui/StationCards'
import { GhostButton } from '../components/ui/Buttons'
import { IconRefresh, IconGlobe, IconSignal, IconAlert, IconPin, IconTag } from '../components/ui/Icons'
import { usePlayer } from '../store/player'
import { useUI } from '../store/ui'
import { useAsync, useLoadMoreSentinel, useStations } from '../hooks/useStations'
import { countryTopTags, radioBrowser } from '../services/providers/radioBrowser'
import type { StationQuery } from '../services/providers/types'

/* ============================================================
   ZENRADIO-AI · DIRECTORY PAGES
   Country → City/Region → Station, Genre → Station,
   Language → Station. All powered by the live directory.
   ============================================================ */

export function countryFlag(code: string): string {
  if (!/^[A-Za-z]{2}$/.test(code)) return ''
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65))
}

/** "deep house" → "Deep House" for display of raw directory tags. */
export function titleCase(s: string): string {
  return s.replace(/\b[\p{L}]/gu, (c) => c.toUpperCase())
}

/** Shared grid: loading, error, empty, pagination — all polished. */
export function StationGrid({ query, pageSize = 30, compact }: { query: StationQuery | null; pageSize?: number; compact?: boolean }) {
  const { stations, loading, loadingMore, error, hasMore, loadMore, reload } = useStations(query, pageSize)
  const playStations = usePlayer((s) => s.playStations)
  const navigate = useUI((s) => s.navigate)

  const sentinel = useLoadMoreSentinel(loadMore, hasMore && !loading && !loadingMore)

  if (loading) return <StationGridSkeleton count={compact ? 6 : 9} compact={compact} />

  if (error) {
    return (
      <div className="empty-state" style={{ padding: '34px 0' }}>
        <div className="es-icon"><IconAlert size={20} /></div>
        <div className="t-h3">The directory went quiet</div>
        <div className="t-sub t-pretty" style={{ maxWidth: 380 }}>{error}</div>
        <GhostButton onClick={reload}><IconRefresh size={15} /> Try again</GhostButton>
      </div>
    )
  }

  if (stations.length === 0) {
    return (
      <div className="empty-state" style={{ padding: '34px 0' }}>
        <div className="es-icon"><IconSignal size={20} /></div>
        <div className="t-h3">No live signals here yet</div>
        <div className="t-sub t-pretty" style={{ maxWidth: 420 }}>
          Viable stations come and go from the directory. Try a neighbouring country, genre or language.
        </div>
        <GhostButton onClick={() => navigate({ name: 'explore' })}>Explore the world →</GhostButton>
      </div>
    )
  }

  return (
    <>
      <div className={compact ? 'radio-grid compact' : 'radio-grid'}>
        {stations.map((s, i) => (
          <StationCard
            key={s.id}
            station={s}
            delay={Math.min((i % 12) * 0.035, 0.35)}
            onPlay={() => {
              void playStations([s, ...stations.filter((x) => x.id !== s.id)], 0, { type: 'radio', id: s.id, title: s.name })
            }}
          />
        ))}
      </div>
      <div ref={sentinel} className="load-more-anchor">
        {loadingMore && <div className="load-more-pill glass"><span className="mini-spinner" /> Tuning more signals…</div>}
        {!hasMore && stations.length > pageSize - 1 && (
          <div className="t-sub" style={{ textAlign: 'center', padding: '18px 0' }}>That's the full dial for this filter.</div>
        )}
      </div>
    </>
  )
}

/* ————— Country ————— */

export function CountryPage({ code, name }: { code: string; name: string }) {
  const navigate = useUI((s) => s.navigate)
  const cc = code.toUpperCase()
  const flag = countryFlag(cc)

  const { data: tags } = useAsync(() => countryTopTags(cc, 220), [cc])
  const { data: regions } = useAsync(() => radioBrowser.regions(cc), [cc])
  const { data: allCountries } = useAsync(() => radioBrowser.countries(), [])
  const countryStat = allCountries?.find((c) => c.code === cc)

  const query = useMemo<StationQuery>(() => ({ countryCode: cc, order: 'votes' }), [cc])

  return (
    <div>
      <div className="dir-hero">
        <div className="dir-hero-mark">{flag || cc}</div>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="dh-eyebrow row g8">
            <IconPin size={13} />
            <span>COUNTRY · {cc}</span>
            {countryStat && <span className="dim-sep">·</span>}
            {countryStat && <span>{countryStat.count.toLocaleString()} LIVE STATIONS</span>}
          </div>
          <WordReveal as="h1" text={name} className="t-hero" />
          <p className="t-body t-dim t-pretty" style={{ maxWidth: 560, marginTop: 6 }}>
            Everything broadcasting from {name} right now — music, news, sport, talk and local voices.
          </p>
        </div>
      </div>

      {tags && tags.length > 0 && (
        <>
          <div className="section-head">
            <h2 className="t-h2">What {name} sounds like</h2>
            <span className="t-sub">Real tags on this country's stations</span>
          </div>
          <div className="chip-row">
            {tags.slice(0, 14).map((t) => (
              <button key={t.name} className="chip" onClick={() => navigate({ name: 'genre', tag: t.name })}>
                {t.name}
                <span className="chip-count">{t.count}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {regions && regions.length > 1 && (
        <>
          <div className="section-head">
            <h2 className="t-h2">Cities, states & regions</h2>
            <span className="t-sub">Broadcast areas as the directory records them</span>
          </div>
          <div className="chip-row">
            {regions.slice(0, 16).map((r) => (
              <button key={r.name} className="chip" onClick={() => navigate({ name: 'region', country: cc, state: r.name })}>
                <IconPin size={11} /> {r.name}
                <span className="chip-count">{r.count}</span>
              </button>
            ))}
          </div>
        </>
      )}

      <div className="section-head" style={{ marginTop: 26 }}>
        <h2 className="t-h2">All stations</h2>
        <span className="t-sub">Sorted by listener votes · live streams only</span>
      </div>
      <StationGrid query={query} />

      <div style={{ height: 12 }} />
      <button className="ghost-btn" onClick={() => navigate({ name: 'explore' })}>← All countries</button>
      <div style={{ height: 30 }} />
    </div>
  )
}

/* ————— Genre / tag ————— */

export function GenrePage({ tag, siblings }: { tag: string; siblings?: string[] }) {
  const navigate = useUI((s) => s.navigate)
  const query = useMemo<StationQuery>(() => ({ tags: [tag], order: 'votes' }), [tag])

  return (
    <div>
      <div className="dir-hero">
        <div className="dir-hero-mark tag"><IconTag size={30} /></div>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="dh-eyebrow row g8">
            <IconGlobe size={13} />
            <span>GENRE / FORMAT</span>
          </div>
          <WordReveal as="h1" text={titleCase(tag)} className="t-hero" />
          <p className="t-body t-dim t-pretty" style={{ maxWidth: 560, marginTop: 6 }}>
            Live stations carrying the <em>{tag}</em> tag in the global directory — from every country that broadcasts it.
          </p>
        </div>
      </div>

      {siblings && siblings.length > 0 && (
        <div className="chip-row" style={{ marginTop: 8 }}>
          {siblings.slice(0, 8).map((s) => (
            <button key={s} className="chip" onClick={() => navigate({ name: 'genre', tag: s })}>{s}</button>
          ))}
        </div>
      )}

      <div className="section-head" style={{ marginTop: 26 }}>
        <h2 className="t-h2">On air worldwide</h2>
        <span className="t-sub">Sorted by listener votes</span>
      </div>
      <StationGrid query={query} />

      <div style={{ height: 12 }} />
      <button className="ghost-btn" onClick={() => navigate({ name: 'explore' })}>← Explore genres</button>
      <div style={{ height: 30 }} />
    </div>
  )
}

/* ————— Language ————— */

export function LanguagePage({ lang }: { lang: string }) {
  const navigate = useUI((s) => s.navigate)
  const query = useMemo<StationQuery>(() => ({ language: lang, order: 'votes' }), [lang])

  return (
    <div>
      <div className="dir-hero">
        <div className="dir-hero-mark lang">A文</div>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="dh-eyebrow row g8">
            <IconGlobe size={13} />
            <span>LANGUAGE</span>
          </div>
          <WordReveal as="h1" text={titleCase(lang)} className="t-hero" />
          <p className="t-body t-dim t-pretty" style={{ maxWidth: 560, marginTop: 6 }}>
            Stations broadcasting primarily in {lang}, wherever in the world they are.
          </p>
        </div>
      </div>

      <div className="section-head" style={{ marginTop: 22 }}>
        <h2 className="t-h2">Live now</h2>
        <span className="t-sub">Sorted by listener votes</span>
      </div>
      <StationGrid query={query} />

      <div style={{ height: 12 }} />
      <button className="ghost-btn" onClick={() => navigate({ name: 'explore' })}>← Explore languages</button>
      <div style={{ height: 30 }} />
    </div>
  )
}

/* ————— Region / state ————— */

export function RegionPage({ country, state }: { country: string; state: string }) {
  const navigate = useUI((s) => s.navigate)
  const cc = country.toUpperCase()
  const flag = countryFlag(cc)
  const query = useMemo<StationQuery>(() => ({ countryCode: cc, state, order: 'votes' }), [cc, state])

  return (
    <div>
      <div className="dir-hero">
        <div className="dir-hero-mark">{flag || cc}</div>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="dh-eyebrow row g8">
            <IconPin size={13} />
            <span>REGION · {cc}</span>
          </div>
          <WordReveal as="h1" text={state} className="t-hero" />
          <p className="t-body t-dim t-pretty" style={{ maxWidth: 560, marginTop: 6 }}>
            Local broadcasters serving {state} — the directory's regional signals for this area.
          </p>
        </div>
      </div>

      <div className="section-head" style={{ marginTop: 22 }}>
        <h2 className="t-h2">Broadcasting here</h2>
        <span className="t-sub">Live streams only</span>
      </div>
      <StationGrid query={query} />

      <div style={{ height: 12 }} />
      <button className="ghost-btn" onClick={() => navigate({ name: 'country', code: cc, countryName: country })}>← Back to {country}</button>
      <div style={{ height: 30 }} />
    </div>
  )
}
