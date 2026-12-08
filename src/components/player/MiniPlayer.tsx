import { AnimatePresence, motion } from 'framer-motion'
import { usePlayer } from '../../store/player'
import { useUI } from '../../store/ui'
import { useLibrary } from '../../store/library'
import { usePlayerClock, fmtTime } from '../../hooks/usePlayerClock'
import { useLiveBadge } from '../../hooks/useLiveBadge'
import { getTrack, getArtist, getStation } from '../../data/catalog'
import { Artwork } from '../ui/Artwork'
import { StationLogo, CoverArtImage } from '../ui/StationLogo'
import { PlayButton } from '../ui/Buttons'
import { Slider } from '../ui/Slider'
import { SwapText } from '../ui/TextReveal'
import {
  IconNext, IconPrev, IconVolume, IconExpand, IconHeart, IconRadio,
} from '../ui/Icons'
import { IdentifyButton } from './Identify'

/* ============================================================
   ZENRADIO-AI · MINI PLAYER
   A floating piece of glass. Expands into the full player.
   Shows the real cover art when a live track is identified,
   the station's own logo when it is not, and the generative
   cover for Engine compositions.
   ============================================================ */

export function MiniPlayer() {
  const item = usePlayer((s) => s.queue[s.index])
  const index = usePlayer((s) => s.index)
  const playing = usePlayer((s) => s.playing)
  const loading = usePlayer((s) => s.loading)
  const error = usePlayer((s) => s.error)
  const context = usePlayer((s) => s.context)
  const volume = usePlayer((s) => s.volume)
  const muted = usePlayer((s) => s.muted)
  const nowPlaying = usePlayer((s) => s.nowPlaying)
  const nowPlayingArtwork = usePlayer((s) => s.nowPlayingArtwork)
  const toggle = usePlayer((s) => s.toggle)
  const next = usePlayer((s) => s.next)
  const prev = usePlayer((s) => s.prev)
  const seek = usePlayer((s) => s.seek)
  const setVolume = usePlayer((s) => s.setVolume)
  const toggleMute = usePlayer((s) => s.toggleMute)
  const setFull = useUI((s) => s.setFullPlayer)
  const navigate = useUI((s) => s.navigate)
  const toast = useUI((s) => s.toast)

  const track = item?.kind === 'engine' ? getTrack(item.trackId) : undefined
  const station = item?.kind === 'station' ? item.station : undefined
  const legacyStation = !station && context?.type === 'station' ? getStation(context.id) : undefined

  const trackId = item?.kind === 'engine' ? item.trackId : null
  const liked = useLibrary((s) => (trackId ? s.likedTracks.includes(trackId) : false))
  const savedStation = useLibrary((s) => (station ? s.savedRadioStations.some((x) => x.id === station.id) : false))
  const toggleSaveStation = useLibrary((s) => s.toggleRadioStation)
  const toggleLike = useLibrary((s) => s.toggleLike)

  const clock = usePlayerClock()
  const liveElapsed = useLiveBadge(station?.id ?? null, playing)

  const dur = track?.durationSec ?? 0
  const frac = dur > 0 ? Math.min(1, clock.playhead / dur) : 0

  const liveTitle = nowPlaying ? (nowPlaying.artist ? `${nowPlaying.artist} — ${nowPlaying.title}` : nowPlaying.title) : ''

  const title = station
    ? station.name
    : track
      ? track.title
      : loading
        ? 'Tuning the signal…'
        : 'Nothing playing'
  const sub = station
    ? liveTitle || [station.country, station.language].filter(Boolean).join(' · ') || 'Live radio'
    : track
      ? (getArtist(track.artistId)?.name ?? '')
      : legacyStation
        ? 'Live station'
        : 'ZenRadio-AI'

  const palette =
    track?.palette ??
    context?.palette ?? {
      primary: [120, 128, 148] as [number, number, number],
      secondary: [170, 170, 180] as [number, number, number],
      deep: [40, 44, 58] as [number, number, number],
      angle: 200,
    }

  const volIconLevel = muted || volume === 0 ? 0 : volume < 0.33 ? 1 : volume < 0.7 ? 2 : 3
  const hasItem = !!track || !!station

  return (
    <motion.div
      layout
      className={`mini-player ${!hasItem && !loading ? 'empty-state-mini' : ''}`}
      initial={{ y: 90, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30, delay: 0.35 }}
    >
      <motion.div
        className="mp-artwork"
        onClick={() => setFull(true)}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.96 }}
        style={{ cursor: hasItem ? 'pointer' : 'default' }}
      >
        {station ? (
          nowPlayingArtwork?.url ? (
            <div className="mp-art-shell">
              <CoverArtImage
                src={nowPlayingArtwork.url}
                eager
                className="cover-fill"
                fallback={<StationLogo station={station} size="100%" radius={14} live={playing} eager />}
              />
            </div>
          ) : (
            <StationLogo station={station} size="100%" radius={14} live={playing} eager />
          )
        ) : track ? (
          <Artwork palette={palette} seed={track.albumId} radius={14} />
        ) : (
          <div style={{ display: 'grid', placeItems: 'center', width: '100%', height: '100%', color: 'var(--ink-low)' }}>
            <IconRadio size={22} />
          </div>
        )}
      </motion.div>

      <div className="mp-center">
        <div className="mp-title-row">
          <AnimatePresence mode="wait">
            <motion.span
              key={item?.kind === 'station' ? `st:${station?.id}:${nowPlaying?.raw ?? ''}` : title}
              initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }}
              transition={{ duration: 0.35 }}
              className="mp-title"
              onClick={() => (hasItem ? setFull(true) : navigate({ name: 'discover' }))}
              style={{ cursor: 'pointer' }}
            >
              {title}
            </motion.span>
          </AnimatePresence>
          <SwapText text={error ? error : sub} className="mp-artist" />
        </div>

        {station ? (
          playing ? (
            <div className="mp-live-row">
              <span className="live-pip"><i /></span>
              <span className="t-label" style={{ color: 'var(--gold)', letterSpacing: '0.14em' }}>
                LIVE{nowPlayingArtwork ? ' · TRACK IDENTIFIED' : ''}
              </span>
              {liveElapsed > 0 && <span className="t-num t-faint" style={{ marginLeft: 4 }}>{fmtTime(liveElapsed)}</span>}
            </div>
          ) : (
            // Never claim to be on air when the transport is silent.
            <span className="t-label t-faint" style={{ letterSpacing: '0.14em' }}>
              {loading ? 'TUNING THE SIGNAL\u2026' : error ? 'SIGNAL LOST' : 'TAP PLAY TO LISTEN'}
            </span>
          )
        ) : legacyStation || context?.type === 'station' ? (
          <span className="t-label" style={{ color: 'var(--gold)', letterSpacing: '0.14em' }}>
            LIVE · {(legacyStation?.name ?? 'ZEN RADIO').toUpperCase()}
          </span>
        ) : (
          <div className="mp-progress">
            <Slider
              value={frac}
              onChange={() => {}}
              onCommit={(v) => track && seek(v * dur)}
              ariaLabel="Track progress"
              height={3}
              color="rgba(248,230,192,0.8)"
            />
          </div>
        )}
      </div>

      <div className="mp-controls">
        <AnimatePresence>
          <IdentifyButton />
          {track && (
            <motion.button
              className="icon-btn sm"
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.7 }}
              onClick={() => {
                toggleLike(track.id)
                toast({ title: liked ? 'Removed from Liked' : 'Saved to Liked songs', icon: 'sparkle' })
              }}
              aria-label="Like track"
            >
              <IconHeart size={15} filled={liked} style={liked ? { color: 'var(--gold)' } : undefined} />
            </motion.button>
          )}
          {station && (
            <motion.button
              className="icon-btn sm"
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.7 }}
              onClick={() => {
                toggleSaveStation(station)
                toast({ title: savedStation ? 'Station removed' : 'Station saved', body: station.name, icon: 'sparkle' })
              }}
              aria-label="Save station"
            >
              <IconHeart size={15} filled={savedStation} style={savedStation ? { color: 'var(--gold)' } : undefined} />
            </motion.button>
          )}
        </AnimatePresence>
        <button className="icon-btn sm hidden-mobile" onClick={() => void prev()} aria-label="Previous">
          <IconPrev size={15} />
        </button>
        <PlayButton playing={playing} loading={loading} size={46} onClick={() => void toggle()} />
        <button className="icon-btn sm" onClick={() => void next()} aria-label="Next">
          <IconNext size={15} />
        </button>

        <div className="mp-volume hidden-mobile">
          <button className="icon-btn sm" onClick={toggleMute} aria-label="Mute">
            <IconVolume size={15} level={volIconLevel as 0 | 1 | 2 | 3} />
          </button>
          <Slider value={muted ? 0 : volume} onChange={setVolume} ariaLabel="Volume" height={4} />
        </div>

        <button className="icon-btn mp-expand" onClick={() => setFull(true)} aria-label="Expand player">
          <IconExpand size={15} />
        </button>
      </div>

      {/* hidden live time for a11y */}
      <span className="visually-hidden t-num">{track ? fmtTime(clock.playhead) : fmtTime(liveElapsed)}</span>
      <span className="visually-hidden">{index >= 0 ? '' : 'queue empty'}</span>
    </motion.div>
  )
}
