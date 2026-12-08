import { useMemo } from 'react'
import { stationSequence, composeFromPrompt } from '../services/ai'
import { motion } from 'framer-motion'
import { WordReveal } from '../components/ui/TextReveal'
import { Clickable } from '../components/ui/Clickable'
import { Artwork } from '../components/ui/Artwork'
import { PlayButton, GhostButton } from '../components/ui/Buttons'
import { IconSparkle, IconChevronRight, IconWave, IconMoon, IconGlobe } from '../components/ui/Icons'
import { usePlayer, itemTrackId, type PlayContext } from '../store/player'
import { useLibrary } from '../store/library'
import { useUI } from '../store/ui'
import {
  ALL_TRACKS, ALL_ARTISTS, STATIONS, MOODS,
  getTrack, getAlbum, getArtist,
} from '../data/catalog'
import { aiPicks, discoverNew, trending } from '../services/ai'
import { StationCard, StationGridSkeleton } from '../components/ui/StationCards'
import { useStations } from '../hooks/useStations'
import { FEATURED_COUNTRIES } from '../data/taxonomy'
import { ProviderBadgeRow } from '../components/player/Identify'
import { countryFlag } from './Directory'
import type { RadioStation } from '../services/providers/types'
import type { Track } from '../lib/types'

/* ============================================================
   ZENRADIO-AI · HOME
   Time-aware hero, continue listening, AI curation, stations,
   moods, trending, artists — editorial, not a card grid.
   ============================================================ */

const STAGGER = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } }
const RISE = {
  hidden: { opacity: 0, y: 18, filter: 'blur(6px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] as const } },
}

export function HomePage() {
  const hour = new Date().getHours()
  const greeting = hour < 5 ? 'Late-night listening' : hour < 12 ? 'Good morning.' : hour < 17 ? 'Good afternoon.' : hour < 22 ? 'Good evening.' : 'Good night.'
  const sub =
    hour < 5 ? 'The quiet hours have the best stations.'
    : hour < 12 ? 'Start slow. The Engine has something warming up.'
    : hour < 17 ? 'Deep in the day — here is your afternoon signal.'
    : hour < 22 ? 'The golden hours, scored.'
    : 'Wind down with the last, softest frequency.'

  const playTrack = usePlayer((s) => s.playTrack)
  const playStations = usePlayer((s) => s.playStations)
  const history = useLibrary((s) => s.history)
  const radioHistory = useLibrary((s) => s.radioHistory)
  const liked = useLibrary((s) => s.likedTracks)
  const navigate = useUI((s) => s.navigate)

  /* ————— Real global radio ————— */
  const world = useStations({ order: 'clicks', limit: 8 }, 8)
  const popHits = useStations({ tags: ['top 40'], limit: 6 }, 6)
  const playWorld = (s: RadioStation, list: RadioStation[]) => {
    void playStations([s, ...list.filter((x) => x.id !== s.id)], 0, { type: 'radio', id: s.id, title: s.name })
  }

  const daySeed = useMemo(() => Math.floor(Date.now() / 3_600_000), [])
  const picks = useMemo(() => aiPicks(daySeed, 8), [daySeed])
  const fresh = useMemo(() => discoverNew(daySeed, 8), [daySeed])
  const hot = useMemo(() => trending(daySeed, 10), [daySeed])

  const recentTracks = history.map((h) => getTrack(h.trackId)).filter(Boolean) as Track[]
  const continueItem = recentTracks[0]

  const heroTrack = picks[0] ?? ALL_TRACKS[0]
  const heroAlbum = heroTrack ? getAlbum(heroTrack.albumId) : undefined
  const heroArtist = heroTrack ? getArtist(heroTrack.artistId) : undefined

  const playFromTracks = (tracks: Track[], ctx: PlayContext) => {
    if (tracks.length === 0) return
    void playTrack(tracks[0].id, tracks.map((t) => t.id), ctx)
  }

  const playStation = (id: string) => {
    const st = STATIONS.find((s) => s.id === id)
    if (!st) return
    const seq = stationSequence(st.matchTags, Date.now() % 100000)
    void playTrack(seq[0], seq, { type: 'station', id: st.id, title: st.name, palette: st.palette })
  }

  const playMood = (moodId: string) => {
    const m = MOODS.find((x) => x.id === moodId)
    if (!m) return
    const res = composeFromPrompt(m.prompts[0])
    void playTrack(res.trackIds[0], res.trackIds, { type: 'ai', id: m.id, title: m.label, palette: res.palette })
  }

  return (
    <div>
      {/* ————— Hero ————— */}
      <section className="hero">
        <motion.div variants={STAGGER} initial="hidden" animate="show" className="hero-greeting">
          <motion.div variants={RISE} className="eyebrow t-micro">
            <IconSparkle size={13} />
            <span>Your signal, interpreted</span>
          </motion.div>
          <motion.div variants={RISE}>
            <WordReveal as="h1" text={`${greeting}`} className="t-hero" />
          </motion.div>
          <motion.p variants={RISE} className="t-body t-dim t-pretty" style={{ maxWidth: 460, fontSize: 15 }}>
            {sub}
          </motion.p>
          <motion.div variants={RISE} className="hero-badge-row" style={{ marginTop: 6 }}>
            <ProviderBadgeRow compact />
          </motion.div>
          <motion.div variants={RISE} className="hero-cta-row">
            <PlayButton
              playing={false}
              size={54}
              onClick={() => playStation('zen-radio')}
              label="Play Zen Radio"
            />
            <div className="col g4">
              <span className="t-h3" style={{ fontSize: 13.5 }}>Play Zen Radio</span>
              <span className="t-sub">The original calm signal</span>
              <span className="t-label">LIVE · CURATED BY THE ENGINE</span>
            </div>
            <GhostButton className="hidden-mobile" onClick={() => navigate({ name: 'explore' })}>
              <IconGlobe size={15} />
              Explore the world
            </GhostButton>
            <GhostButton className="hidden-mobile" onClick={() => navigate({ name: 'discover' })}>
              <IconSparkle size={15} />
              Ask the Engine
            </GhostButton>
          </motion.div>
        </motion.div>

        <motion.div
          variants={STAGGER}
          initial="hidden"
          animate="show"
          className="hero-art-panel"
          onClick={() => heroTrack && playFromTracks([heroTrack], { type: 'ai', id: 'hero', title: 'ZenRadio Picks', palette: heroTrack.palette })}
          whileHover={{ y: -4 }}
        >
          {heroAlbum && (
            <>
              <Artwork palette={heroAlbum.palette} seed={heroAlbum.id} radius={0} motionless />
              <div className="hero-art-info">
                <motion.span variants={RISE} className="t-micro t-gold">FEATURED · {heroArtist?.name.toUpperCase()}</motion.span>
                <motion.span variants={RISE} className="t-h2">{heroAlbum.title}</motion.span>
                <motion.span variants={RISE} className="t-sub">{heroAlbum.year} · {heroAlbum.description}</motion.span>
              </div>
            </>
          )}
        </motion.div>
      </section>

      {/* ————— Live worldwide ————— */}
      <SectionHead title="Live around the world" sub="Trending signals from the global directory" onMore={() => navigate({ name: 'explore' })} />
      {world.loading ? (
        <StationGridSkeleton count={8} />
      ) : world.stations.length > 0 ? (
        <div className="radio-grid">
          {world.stations.slice(0, 8).map((s, i) => (
            <StationCard key={s.id} station={s} onPlay={(x) => playWorld(x, world.stations)} delay={Math.min(i * 0.03, 0.3)} />
          ))}
        </div>
      ) : (
        <div className="glass state-panel">
          <span className="t-sub">The directory is quiet right now — the Engine below is always on.</span>
        </div>
      )}

      {/* ————— Countries ————— */}
      <SectionHead title="World radio" sub="Pick a country, hear its stations" onMore={() => navigate({ name: 'explore' })} />
      <div className="chip-row">
        {FEATURED_COUNTRIES.slice(0, 12).map((c) => (
          <button key={c.code} className="chip" onClick={() => navigate({ name: 'country', code: c.code, countryName: c.name })}>
            {countryFlag(c.code)} {c.name}
          </button>
        ))}
      </div>

      {/* ————— Chart music ————— */}
      <SectionHead title="Hot hits right now" sub="Chart-topping music from around the world" onMore={() => navigate({ name: 'genre', tag: 'pop', siblings: ['top 40', 'hits', 'charts'] })} />
      {popHits.loading ? (
        <StationGridSkeleton count={6} compact />
      ) : (
        <div className="radio-grid compact">
          {popHits.stations.slice(0, 6).map((s, i) => (
            <StationCard key={s.id} station={s} onPlay={(x) => playWorld(x, popHits.stations)} delay={Math.min(i * 0.03, 0.25)} />
          ))}
        </div>
      )}

      {/* ————— Recently played stations ————— */}
      {radioHistory.length > 0 && (
        <>
          <SectionHead title="Recently on your dial" sub="Live stations you tuned into" />
          <div className="radio-grid compact">
            {radioHistory.slice(0, 4).map((h, i) => (
              <StationCard key={h.station.id} station={h.station} onPlay={(x) => playWorld(x, radioHistory.map((r) => r.station))} delay={Math.min(i * 0.03, 0.2)} />
            ))}
          </div>
        </>
      )}

      {/* ————— Continue listening ————— */}
      {continueItem && (
        <>
          <SectionHead title="Continue Listening" />
          <motion.div
            className="feature-strip"
            variants={STAGGER}
            initial="hidden"
            animate="show"
            style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))' }}
          >
            {recentTracks.slice(0, 4).map((t, i) => (
              <motion.button
                key={t.id}
                variants={RISE}
                className="feature-cell"
                onClick={() => {
                  const ctx: PlayContext = { type: 'library', id: 'history', title: history[i]?.contextTitle ?? 'Recently played' }
                  void playTrack(t.id, [t.id], ctx)
                }}
              >
                <Artwork palette={t.palette} seed={t.albumId} size={46} radius={10} />
                <span className="fc-meta grow">
                  <span className="t-h3 ellipsis">{t.title}</span>
                  <span className="t-sub ellipsis">{getArtist(t.artistId)?.name}</span>
                </span>
              </motion.button>
            ))}
          </motion.div>
        </>
      )}

      {/* ————— Engine world ————— */}
      <div className="section-divider">
        <span className="t-label">THE ENGINE · GENERATIVE FREQUENCIES</span>
      </div>

      {/* ————— AI Picks ————— */}
      <SectionHead title="AI Picks" sub="Chosen for you by the Engine" onMore={() => navigate({ name: 'discover' })} />
      <TrackRow tracks={picks} />

      {/* ————— Stations ————— */}
      <SectionHead title="Recommended Stations" onMore={() => navigate({ name: 'radio' })} />
      <motion.div
        className="hrow card-2x"
        variants={STAGGER}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: '-40px' }}
      >
        {STATIONS.slice(0, 6).map((st) => (
          <motion.button
            key={st.id}
            variants={RISE}
            className="station-card"
            onClick={() => playStation(st.id)}
            style={{
              ['--sc1' as string]: st.palette.primary.join(','),
              ['--sc2' as string]: st.palette.secondary.join(','),
              ['--sc3' as string]: st.palette.deep.join(','),
            }}
          >
            <span className="station-live"><i />ON AIR</span>
            <span className="station-content">
              <span className="t-h2">{st.name}</span>
              <span className="t-sub" style={{ color: 'rgba(255,255,255,0.7)' }}>{st.tagline}</span>
            </span>
          </motion.button>
        ))}
      </motion.div>

      {/* ————— Moods ————— */}
      <SectionHead title="Mood-based listening" onMore={() => navigate({ name: 'moods' })} />
      <motion.div
        style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 12 }}
        variants={STAGGER}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: '-40px' }}
      >
        {MOODS.map((m) => (
          <motion.button
            key={m.id}
            variants={RISE}
            className="mood-card"
            onClick={() => playMood(m.id)}
            style={{
              ['--sc1' as string]: m.palette.primary.join(','),
              ['--sc2' as string]: m.palette.secondary.join(','),
              ['--sc3' as string]: m.palette.deep.join(','),
            }}
          >
            <span className="mood-bg" />
            <span className="mood-content">
              <span className="t-h3" style={{ color: '#fff' }}>{m.label}</span>
              <span className="mood-hint">{m.hint}</span>
            </span>
          </motion.button>
        ))}
      </motion.div>

      {/* ————— Discover something new ————— */}
      <SectionHead title="Discover Something New" sub="Low plays, high signal" />
      <TrackRow tracks={fresh} />

      {/* ————— Trending ————— */}
      <SectionHead title="Trending" sub="What the airwaves love right now" />
      <TrackRow tracks={hot} />

      {/* ————— Artists ————— */}
      <SectionHead title="Artists" onMore={() => navigate({ name: 'library' })} />
      <motion.div className="artist-row" variants={STAGGER} initial="hidden" whileInView="show" viewport={{ once: true }}>
        {ALL_ARTISTS.map((a) => (
          <motion.button key={a.id} variants={RISE} className="artist-cell" onClick={() => navigate({ name: 'artist', id: a.id })}>
            <Artwork palette={a.palette} seed={a.id} size={92} radius={999} />
            <span className="artist-name">{a.name}</span>
          </motion.button>
        ))}
      </motion.div>

      {/* ————— Late-night note ————— */}
      <section className="glass glass-tinted ai-session" style={{ marginTop: 30 }}>
        <div className="row g14">
          <span style={{ color: 'var(--gold)' }}>{hour < 12 ? <IconWave size={22} /> : <IconMoon size={22} />}</span>
          <div className="grow">
            <div className="t-h3">A note from the Engine</div>
            <div className="t-sub t-pretty">
              {liked.length > 0
                ? `You have liked ${liked.length} track${liked.length === 1 ? '' : 's'}. The Engine is quietly learning what moves you — describe a feeling on the Discover page and it will find the rest.`
                : 'Nothing liked yet. Play a station, tap a heart, and the Engine starts learning what moves you.'}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

function SectionHead({ title, sub, onMore }: { title: string; sub?: string; onMore?: () => void }) {
  return (
    <div className="section-head">
      <div>
        <h2 className="t-h2">{title}</h2>
        {sub && <div className="t-sub" style={{ marginTop: 2 }}>{sub}</div>}
      </div>
      {onMore && (
        <button className="more-link" onClick={onMore}>
          More <IconChevronRight size={13} />
        </button>
      )}
    </div>
  )
}

function TrackRow({ tracks }: { tracks: Track[] }) {
  const playTrack = usePlayer((s) => s.playTrack)
  const currentId = usePlayer((s) => itemTrackId(s.queue[s.index]))
  const playing = usePlayer((s) => s.playing)

  return (
    <motion.div className="hrow" variants={STAGGER} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-40px' }}>
      {tracks.map((t) => {
        const album = getAlbum(t.albumId)
        const artist = getArtist(t.artistId)
        const isCurrent = currentId === t.id
        return (
          <Clickable
            key={t.id}
            variants={RISE}
            className={`track-card glass-int ${isCurrent ? 'current-card' : ''}`}
            onClick={() => void playTrack(t.id, tracks.map((x) => x.id), { type: 'ai', id: 'home-row', title: 'ZenRadio picks', palette: t.palette })}
          >
            <div style={{ position: 'relative' }}>
              <Artwork palette={album?.palette ?? t.palette} seed={t.albumId} radius={14} />
              <span className="hover-play">
                <PlayButton playing={false} size={38} onClick={() => void playTrack(t.id, tracks.map((x) => x.id), { type: 'ai', id: 'home-row', title: 'ZenRadio picks', palette: t.palette })} />
              </span>
            </div>
            <span className="track-meta">
              <span className="t-h3">{t.title}</span>
              <span className="t-sub ellipsis">{artist?.name}</span>
            </span>
            {isCurrent && (
              <span className={`eq-bars ${playing ? '' : 'paused'}`} style={{ position: 'absolute', top: 20, left: 20 }}>
                <i /><i /><i /><i />
              </span>
            )}
          </Clickable>
        )
      })}
    </motion.div>
  )
}

