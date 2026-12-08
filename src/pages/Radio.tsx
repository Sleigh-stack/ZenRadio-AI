import { motion } from 'framer-motion'
import { WordReveal } from '../components/ui/TextReveal'
import { StationCard, StationGridSkeleton } from '../components/ui/StationCards'
import { GhostButton } from '../components/ui/Buttons'
import { IconGlobe, IconSparkle, IconAlert, IconRefresh } from '../components/ui/Icons'
import { usePlayer } from '../store/player'
import { useUI } from '../store/ui'
import { useStations } from '../hooks/useStations'
import { STATIONS } from '../data/catalog'
import { stationSequence } from '../services/ai'
import { MUSIC_CATEGORIES } from '../data/taxonomy'
import { StatePanel } from './Explore'
import { ProviderBadgeRow } from '../components/player/Identify'
import type { RadioStation } from '../services/providers/types'
import type { Station } from '../lib/types'

/* ============================================================
   ZENRADIO-AI · RADIO
   Two worlds, one dial: live stations from every country, and
   the Engine's own generative signals. Click to tune in.
   ============================================================ */

const STAGGER = { hidden: {}, show: { transition: { staggerChildren: 0.045 } } }
const RISE = {
  hidden: { opacity: 0, y: 20, filter: 'blur(6px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] as const } },
}

export function RadioPage() {
  const playStations = usePlayer((s) => s.playStations)
  const playTrack = usePlayer((s) => s.playTrack)
  const navigate = useUI((s) => s.navigate)
  const currentCtx = usePlayer((s) => s.context)

  const world = useStations({ order: 'clicks', limit: 12 }, 12)

  const playWorld = (s: RadioStation, list: RadioStation[]) => {
    void playStations([s, ...list.filter((x) => x.id !== s.id)], 0, { type: 'radio', id: s.id, title: s.name })
  }

  const playStation = (st: Station) => {
    const seq = stationSequence(st.matchTags, Date.now() % 100000)
    void playTrack(seq[0], seq, { type: 'station', id: st.id, title: st.name, palette: st.palette })
  }

  const kinds: { id: Station['kind'] | 'all'; label: string }[] = [
    { id: 'all', label: 'All signals' },
    { id: 'mood', label: 'Moods' },
    { id: 'genre', label: 'Genres' },
    { id: 'era', label: 'Eras' },
    { id: 'activity', label: 'Activities' },
  ]

  return (
    <div>
      <div className="page-hero">
        <WordReveal as="h1" text="Radio." className="t-hero" />
        <p className="t-body t-dim t-pretty" style={{ maxWidth: 560 }}>
          Music-only live signals from every country — alongside the Engine's own
          generative frequencies, composed moment by moment.
        </p>
        <div className="row g10 wrap" style={{ marginTop: 12 }}>
          <GhostButton className="primary" onClick={() => navigate({ name: 'explore' })}>
            <IconGlobe size={15} /> Explore the world
          </GhostButton>
          <GhostButton onClick={() => navigate({ name: 'discover' })}>
            <IconSparkle size={15} /> Ask for anything
          </GhostButton>
        </div>
        <div style={{ marginTop: 12 }}>
          <ProviderBadgeRow />
        </div>
      </div>

      {/* ————— Live worldwide ————— */}
      <div className="section-head">
        <div>
          <h2 className="t-h2">Live around the world</h2>
          <div className="t-sub" style={{ marginTop: 2 }}>What the planet is listening to right now</div>
        </div>
        <button className="more-link" onClick={() => navigate({ name: 'explore' })}>
          All countries <IconGlobe size={13} />
        </button>
      </div>
      {world.loading ? (
        <StationGridSkeleton count={8} />
      ) : world.error ? (
        <StatePanel
          icon={<IconAlert size={18} />}
          title="The directory went quiet"
          body={world.error}
          action={<GhostButton onClick={world.reload}><IconRefresh size={14} /> Retry</GhostButton>}
        />
      ) : (
        <div className="radio-grid">
          {world.stations.slice(0, 12).map((s, i) => (
            <StationCard key={s.id} station={s} onPlay={(x) => playWorld(x, world.stations)} delay={Math.min(i * 0.03, 0.3)} />
          ))}
        </div>
      )}

      {/* ————— Music genres ————— */}
      <div className="section-head" style={{ marginTop: 34 }}>
        <div>
          <h2 className="t-h2">By genre</h2>
          <div className="t-sub" style={{ marginTop: 2 }}>Every sound the directory carries</div>
        </div>
      </div>
      <div className="chip-row">
        {MUSIC_CATEGORIES.map((c) => (
          <button key={c.id} className="chip" onClick={() => navigate({ name: 'genre', tag: c.tag, siblings: c.siblings })}>
            {c.label}
          </button>
        ))}
      </div>

      {/* ————— Engine signals ————— */}
      <div className="section-head" style={{ marginTop: 44 }}>
        <div>
          <h2 className="t-h2">Engine signals</h2>
          <div className="t-sub" style={{ marginTop: 2 }}>
            Generative frequencies composed live in your browser — never the same hour twice
          </div>
        </div>
      </div>
      {kinds.map((k) => {
        const list = k.id === 'all' ? STATIONS : STATIONS.filter((s) => s.kind === k.id)
        if (list.length === 0) return null
        return (
          <section key={k.id}>
            <div className="t-label" style={{ padding: '10px 2px 8px' }}>{k.label.toUpperCase()}</div>
            <motion.div className="hrow card-2x" variants={STAGGER} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-30px' }}>
              {list.map((st) => {
                const isCurrent = currentCtx?.type === 'station' && currentCtx.id === st.id
                return (
                  <motion.button
                    key={st.id}
                    variants={RISE}
                    className="station-card"
                    onClick={() => playStation(st)}
                    style={{
                      ['--sc1' as string]: st.palette.primary.join(','),
                      ['--sc2' as string]: st.palette.secondary.join(','),
                      ['--sc3' as string]: st.palette.deep.join(','),
                    }}
                  >
                    <span className="station-live">
                      <i />
                      {isCurrent ? 'TUNED IN' : 'ON AIR'}
                    </span>
                    <span className="station-content">
                      <span className="t-h2">{st.name}</span>
                      <span className="t-sub" style={{ color: 'rgba(255,255,255,0.72)' }}>{st.tagline}</span>
                      <span className="t-label" style={{ marginTop: 6, color: 'rgba(255,255,255,0.5)' }}>
                        {st.kind.toUpperCase()} · ENERGY {Math.round(st.energy * 100)}
                      </span>
                    </span>
                  </motion.button>
                )
              })}
            </motion.div>
          </section>
        )
      })}

      <div style={{ height: 8 }} />
      <button className="ghost-btn" onClick={() => navigate({ name: 'moods' })}>
        Or start from a mood →
      </button>
      <div style={{ height: 40 }} />
    </div>
  )
}
