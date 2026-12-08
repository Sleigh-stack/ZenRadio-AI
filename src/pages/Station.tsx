import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { WordReveal } from '../components/ui/TextReveal'
import { Artwork } from '../components/ui/Artwork'
import { PlayButton, GhostButton } from '../components/ui/Buttons'
import { IconHeart, IconSparkle } from '../components/ui/Icons'
import { usePlayer, itemTrackId } from '../store/player'
import { useLibrary } from '../store/library'
import { useUI } from '../store/ui'
import { getStation, getArtist, getAlbum, getTrack } from '../data/catalog'
import { composeSimilar, stationSequence } from '../services/ai'
import { fmtTime } from '../hooks/usePlayerClock'
import type { PlayContext } from '../store/player'

/* ============================================================
   ZENRADIO-AI · STATION PAGE
   ============================================================ */

export function StationPage({ id }: { id: string }) {
  const station = getStation(id)
  const playTrack = usePlayer((s) => s.playTrack)
  const navigate = useUI((s) => s.navigate)
  const ctx = usePlayer((s) => s.context)
  const currentId = usePlayer((s) => itemTrackId(s.queue[s.index]))
  const playing = usePlayer((s) => s.playing)
  const saved = useLibrary((s) => s.savedStations.includes(id))
  const toggleStation = useLibrary((s) => s.toggleStation)

  const seq = useMemo(() => (station ? stationSequence(station.matchTags, 42) : []), [station])

  if (!station) {
    return (
      <div className="empty-state">
        <div className="es-icon"><IconSparkle size={22} /></div>
        <div className="t-h3">This station drifted away</div>
        <div className="t-sub">The signal you are looking for is not broadcasting right now.</div>
        <GhostButton onClick={() => navigate({ name: 'radio' })}>Back to Radio</GhostButton>
      </div>
    )
  }

  const stCtx: PlayContext = { type: 'station', id: station.id, title: station.name, palette: station.palette }
  const isTuned = ctx?.type === 'station' && ctx.id === station.id

  const playAll = () => {
    if (seq.length === 0) return
    void playTrack(seq[0], seq, stCtx)
  }

  return (
    <div>
      <div className="detail-hero">
        <div style={{ position: 'relative' }}>
          <Artwork palette={station.palette} seed={station.id} radius={22} />
          <div style={{ position: 'absolute', top: 12, left: 12 }}>
            <span className="station-live" style={{ position: 'static' }}>
              <i />ON AIR
            </span>
          </div>
        </div>
        <div>
          <div className="dh-eyebrow">{station.kind} station · {station.curator}</div>
          <WordReveal as="h1" text={station.name} className="t-hero" />
          <p className="t-body t-dim t-pretty dh-desc" style={{ marginTop: 8 }}>{station.description}</p>
          <div className="detail-actions">
            <PlayButton playing={false} size={52} onClick={playAll} label={`Play ${station.name}`} />
            <div className="col">
              <span className="t-h3" style={{ fontSize: 13.5 }}>Tune in</span>
              <span className="t-sub">{seq.length} tracks in rotation</span>
            </div>
            <GhostButton
              onClick={() => toggleStation(station.id)}
              style={{ marginLeft: 8 }}
            >
              <IconHeart size={15} filled={saved} />
              {saved ? 'Saved' : 'Save station'}
            </GhostButton>
          </div>
        </div>
      </div>

      <div className="section-head">
        <h2 className="t-h2">On the air now</h2>
        <span className="t-sub">Sequenced live · reshuffles every visit</span>
      </div>
      <div className="station-tracks">
        {seq.map((tid, i) => {
          const t = getTrackSafe(tid)
          if (!t) return null
          const isCurrent = currentId === tid && isTuned
          return (
            <motion.button
              key={tid}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.03, 0.5), duration: 0.5 }}
              className={`station-row ${isCurrent ? 'current' : ''}`}
              onClick={() => void playTrack(tid, seq, stCtx)}
            >
              <span className="idx">{isCurrent ? '▶' : String(i + 1).padStart(2, '0')}</span>
              <span className="row-art">
                <Artwork palette={t.palette} seed={t.albumId} radius={10} />
              </span>
              <span className="col" style={{ gap: 1 }}>
                <span className="row-title">{t.title}</span>
                <span className="row-artist">{getArtist(t.artistId)?.name} · {getAlbum(t.albumId)?.title}</span>
              </span>
              <span className="row-dur hidden-mobile">{fmtTime(t.durationSec)}</span>
              <span className="row-dur hidden-mobile">{t.tags[0]}</span>
              {isCurrent && (
                <span className={`eq-bars ${playing ? '' : 'paused'}`}>
                  <i /><i /><i /><i />
                </span>
              )}
              {!isCurrent && <span />}
            </motion.button>
          )
        })}
      </div>

      {/* Related discoveries */}
      <div className="section-head">
        <h2 className="t-h2">Related discoveries</h2>
        <span className="t-sub">The Engine's neighbors of this signal</span>
      </div>
      <p className="t-sub t-pretty" style={{ maxWidth: 560 }}>
        {composeSimilar(seq[0] ?? station.id, 6).narrative}
      </p>
      <div style={{ height: 8 }} />
      <button className="ghost-btn" onClick={() => navigate({ name: 'radio' })}>
        ← All stations
      </button>
      <div style={{ height: 30 }} />
    </div>
  )
}

function getTrackSafe(id: string) {
  return getTrack(id)
}
