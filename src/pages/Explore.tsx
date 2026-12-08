import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { WordReveal } from '../components/ui/TextReveal'
import { StationCard, StationGridSkeleton, StationRow } from '../components/ui/StationCards'
import { GhostButton } from '../components/ui/Buttons'
import {
  IconGlobe, IconSearch, IconSignal, IconPin, IconSparkle, IconRefresh, IconAlert,
} from '../components/ui/Icons'
import { usePlayer } from '../store/player'
import { useLibrary } from '../store/library'
import { useUI } from '../store/ui'
import { useAsync, useStations } from '../hooks/useStations'
import { radioBrowser } from '../services/providers/radioBrowser'
import { MUSIC_CATEGORIES } from '../data/taxonomy'
import type { RadioStation } from '../services/providers/types'
import { countryFlag } from './Directory'

/* ============================================================
   ZENRADIO-AI · EXPLORE
   The world's radio, organised for wandering: countries, genres,
   formats, languages, regions, trending and nearby — no maps,
   just real signals and real metadata.
   ============================================================ */

const STAGGER = { hidden: {}, show: { transition: { staggerChildren: 0.035 } } }

export function ExplorePage() {
  const navigate = useUI((s) => s.navigate)
  const playStations = usePlayer((s) => s.playStations)
  const radioHistory = useLibrary((s) => s.radioHistory)

  const countries = useAsync(() => radioBrowser.countries(), [])
  const languages = useAsync(() => radioBrowser.languages(), [])
  const trendingStations = useStations({ order: 'clicks', limit: 12 }, 12)

  const [nearbyState, setNearbyState] = useState<'idle' | 'locating' | 'done' | 'denied' | 'error'>('idle')
  const [nearby, setNearby] = useState<RadioStation[]>([])

  const play = (s: RadioStation, list?: RadioStation[]) => {
    const queue = list && list.length > 1 ? [s, ...list.filter((x) => x.id !== s.id)] : [s]
    void playStations(queue, 0, { type: 'radio', id: s.id, title: s.name })
  }

  const topCountries = useMemo(() => (countries.data ?? []).slice(0, 30), [countries.data])
  const topLanguages = useMemo(() => (languages.data ?? []).slice(0, 22), [languages.data])
  const featuredLanguages = useMemo(
    () =>
      ['hindi', 'japanese', 'korean', 'arabic', 'spanish', 'french', 'german', 'portuguese', 'tamil', 'swahili']
        .map((name) => topLanguages.find((l) => l.name.toLowerCase() === name))
        .filter((l): l is NonNullable<typeof l> => !!l),
    [topLanguages],
  )

  const findNearby = () => {
    if (!('geolocation' in navigator)) {
      setNearbyState('denied')
      return
    }
    setNearbyState('locating')
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const page = await radioBrowser.search({
            geo: { lat: pos.coords.latitude, lng: pos.coords.longitude, distanceKm: 120 },
            limit: 12,
          })
          setNearby(page.stations)
          setNearbyState(page.stations.length > 0 ? 'done' : 'error')
        } catch {
          setNearbyState('error')
        }
      },
      () => setNearbyState('denied'),
      { timeout: 9000, maximumAge: 10 * 60 * 1000 },
    )
  }

  return (
    <div>
      {/* ————— Hero ————— */}
      <div className="explore-hero">
        <div className="eh-glow" />
        <div style={{ position: 'relative' }}>
          <div className="eyebrow t-micro"><IconGlobe size={13} /><span>The world, on air</span></div>
          <h1 style={{ marginTop: 8 }}>
            <WordReveal text="Every country." delay={0.05} />
            <WordReveal text="Every frequency." delay={0.16} />
            <WordReveal text="Right now." delay={0.27} />
          </h1>
          <p className="t-body t-dim t-pretty" style={{ maxWidth: 560, marginTop: 10 }}>
            {countries.data
              ? `${countries.data.length} countries · ${languages.data?.length ?? '—'} languages · thousands of live stations`
              : 'Live stations from every corner of the directory'}
            {' '}— news, sport, talk, and every genre of music. No maps, no borders; just press play.
          </p>
          <div className="row g10 wrap" style={{ marginTop: 18 }}>
            <GhostButton className="primary" onClick={() => navigate({ name: 'search' })}>
              <IconSearch size={15} /> Search the world
            </GhostButton>
            <GhostButton onClick={() => navigate({ name: 'discover' })}>
              <IconSparkle size={15} /> Ask for anything
            </GhostButton>
            <GhostButton onClick={findNearby}>
              <IconPin size={15} /> {nearbyState === 'locating' ? 'Locating…' : 'Radio near me'}
            </GhostButton>
          </div>
          {nearbyState === 'denied' && (
            <div className="t-sub" style={{ marginTop: 10 }}>Location is unavailable — that's fine, the world is above.</div>
          )}
          {nearbyState === 'error' && (
            <div className="t-sub" style={{ marginTop: 10 }}>No stations answered for your area right now.</div>
          )}
        </div>

        <motion.div
          className="eh-art"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="eh-orbit o1" />
          <div className="eh-orbit o2" />
          <div className="eh-orbit o3" />
          <div className="eh-core"><IconSignal size={34} /></div>
        </motion.div>
      </div>

      {/* ————— Nearby results ————— */}
      {nearby.length > 0 && (
        <>
          <div className="section-head">
            <div>
              <h2 className="t-h2">Radio near you</h2>
              <div className="t-sub" style={{ marginTop: 2 }}>Live within ~120 km of your location</div>
            </div>
          </div>
          <div className="radio-grid">
            {nearby.map((s, i) => (
              <StationCard key={s.id} station={s} onPlay={(x) => play(x, nearby)} delay={Math.min(i * 0.03, 0.3)} />
            ))}
          </div>
        </>
      )}

      {/* ————— Jump back in ————— */}
      {radioHistory.length > 0 && (
        <>
          <div className="section-head">
            <div>
              <h2 className="t-h2">Jump back in</h2>
              <div className="t-sub" style={{ marginTop: 2 }}>Stations you listened to recently</div>
            </div>
          </div>
          <div className="search-col" style={{ maxWidth: 860 }}>
            {radioHistory.slice(0, 4).map((h, i) => (
              <StationRow key={h.station.id} station={h.station} onPlay={(s) => play(s)} index={i} />
            ))}
          </div>
        </>
      )}

      {/* ————— Trending worldwide ————— */}
      <div className="section-head">
        <div>
          <h2 className="t-h2">Trending worldwide</h2>
          <div className="t-sub" style={{ marginTop: 2 }}>Most clicked in the global directory right now</div>
        </div>
      </div>
      {trendingStations.loading ? (
        <StationGridSkeleton count={8} />
      ) : trendingStations.error ? (
        <StatePanel icon={<IconAlert size={18} />} title="The directory is quiet" body={trendingStations.error} action={<GhostButton onClick={trendingStations.reload}><IconRefresh size={14} /> Retry</GhostButton>} />
      ) : (
        <div className="radio-grid">
          {trendingStations.stations.slice(0, 12).map((s, i) => (
            <StationCard key={s.id} station={s} onPlay={(x) => play(x, trendingStations.stations)} delay={Math.min(i * 0.03, 0.3)} />
          ))}
        </div>
      )}

      {/* ————— Countries ————— */}
      <div className="section-head" style={{ marginTop: 34 }}>
        <div>
          <h2 className="t-h2">Browse by country</h2>
          <div className="t-sub" style={{ marginTop: 2 }}>
            {countries.data ? `${countries.data.length} countries in the directory` : 'Countries from the directory'}
          </div>
        </div>
      </div>
      {countries.loading ? (
        <div className="wave-grid">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="glass skeleton-card tall" style={{ animationDelay: `${i * 60}ms` }}>
              <div className="sk-logo shimmer" style={{ width: 40, height: 40 }} />
              <div className="sk-line shimmer" style={{ width: '70%' }} />
              <div className="sk-line shimmer short" style={{ width: '40%' }} />
            </div>
          ))}
        </div>
      ) : (
        <motion.div className="wave-grid" variants={STAGGER} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-40px' }}>
          {topCountries.map((c) => (
            <motion.button
              key={c.code}
              variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] as const } } }}
              className="country-tile glass"
              onClick={() => navigate({ name: 'country', code: c.code, countryName: c.name })}
            >
              <span className="ct-flag">{countryFlag(c.code)}</span>
              <span className="ct-name ellipsis">{c.name}</span>
              <span className="ct-count t-num">{c.count.toLocaleString()}</span>
            </motion.button>
          ))}
        </motion.div>
      )}

      {/* ————— Genres ————— */}
      <div className="section-head" style={{ marginTop: 34 }}>
        <div>
          <h2 className="t-h2">Every genre</h2>
          <div className="t-sub" style={{ marginTop: 2 }}>Real tags from real stations</div>
        </div>
      </div>
      <div className="chip-row" style={{ marginBottom: 14 }}>
        {MUSIC_CATEGORIES.slice(0, 18).map((c) => (
          <button key={c.id} className="chip lg" onClick={() => navigate({ name: 'genre', tag: c.tag, siblings: c.siblings })}>
            {c.label}
          </button>
        ))}
      </div>
      <div className="radio-grid compact">
        {MUSIC_CATEGORIES.slice(18).map((c, i) => (
          <button
            key={c.id}
            className="category-tile glass"
            onClick={() => navigate({ name: 'genre', tag: c.tag, siblings: c.siblings })}
            style={{ animationDelay: `${i * 40}ms`, ['--hue' as string]: String((i * 47 + 205) % 360) }}
          >
            <span className="ct-label">{c.label}</span>
            <span className="ct-sub">{c.siblings[0]}</span>
          </button>
        ))}
      </div>

      {/* ————— Languages ————— */}
      <div className="section-head" style={{ marginTop: 34 }}>
        <div>
          <h2 className="t-h2">Listen in your language</h2>
          <div className="t-sub" style={{ marginTop: 2 }}>
            {languages.data ? `${languages.data.length} languages broadcast worldwide` : 'Languages from the directory'}
          </div>
        </div>
      </div>
      <div className="chip-row" style={{ marginBottom: 12 }}>
        {featuredLanguages.map((l) => (
          <button key={l.name} className="chip" onClick={() => navigate({ name: 'language', lang: l.name })}>
            {l.name}
            <span className="chip-count">{l.count.toLocaleString()}</span>
          </button>
        ))}
      </div>
      <div className="chip-row">
        {topLanguages
          .filter((l) => !featuredLanguages.some((f) => f.name === l.name))
          .slice(0, 24)
          .map((l) => (
            <button key={l.name} className="chip" onClick={() => navigate({ name: 'language', lang: l.name })}>
              {l.name}
            </button>
          ))}
      </div>

      <div style={{ height: 40 }} />
    </div>
  )
}

export function StatePanel({
  icon,
  title,
  body,
  action,
}: {
  icon: React.ReactNode
  title: string
  body: string
  action?: React.ReactNode
}) {
  return (
    <div className="glass state-panel">
      <div className="es-icon" style={{ margin: 0 }}>{icon}</div>
      <div className="col g4 grow" style={{ minWidth: 0 }}>
        <span className="t-h3">{title}</span>
        <span className="t-sub t-pretty">{body}</span>
      </div>
      {action}
    </div>
  )
}
