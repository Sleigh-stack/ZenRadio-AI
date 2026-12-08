import { motion } from 'framer-motion'
import { WordReveal } from '../components/ui/TextReveal'
import { Artwork } from '../components/ui/Artwork'
import { PlayButton, GhostButton } from '../components/ui/Buttons'
import { IconHeart, IconChevronLeft } from '../components/ui/Icons'
import { usePlayer, itemTrackId, type PlayContext } from '../store/player'
import { useLibrary } from '../store/library'
import { useUI } from '../store/ui'
import { getAlbum, getArtist, tracksOfAlbum } from '../data/catalog'
import { fmtTime, fmtPlays } from '../hooks/usePlayerClock'

/* ============================================================
   ZENRADIO-AI · ALBUM PAGE
   ============================================================ */

export function AlbumPage({ id }: { id: string }) {
  const album = getAlbum(id)
  const playTrack = usePlayer((s) => s.playTrack)
  const navigate = useUI((s) => s.navigate)
  const currentId = usePlayer((s) => itemTrackId(s.queue[s.index]))
  const playing = usePlayer((s) => s.playing)
  const ctxType = usePlayer((s) => s.context)
  const saved = useLibrary((s) => s.savedAlbums.includes(id))
  const toggleAlbum = useLibrary((s) => s.toggleAlbum)

  if (!album) {
    return (
      <div className="empty-state">
        <div className="t-h3">Album not found</div>
        <GhostButton onClick={() => navigate({ name: 'home' })}>Back home</GhostButton>
      </div>
    )
  }

  const artist = getArtist(album.artistId)
  const tracks = tracksOfAlbum(album.id)
  const ctx: PlayContext = { type: 'album', id: album.id, title: album.title, palette: album.palette }
  const isThisPlaying = ctxType?.type === 'album' && ctxType.id === album.id

  return (
    <div>
      <div className="detail-hero">
        <Artwork palette={album.palette} seed={album.id} radius={20} />
        <div>
          <div className="dh-eyebrow">Album · {album.year}</div>
          <WordReveal as="h1" text={album.title} className="t-hero" />
          <p className="t-body t-dim t-pretty dh-desc" style={{ marginTop: 8 }}>
            {album.description}
          </p>
          <button className="t-sub row g6" style={{ marginTop: 10, gap: 6 }} onClick={() => navigate({ name: 'artist', id: album.artistId })}>
            <Artwork palette={artist?.palette ?? album.palette} seed={album.artistId} size={22} radius={999} />
            <span style={{ fontWeight: 600, color: 'var(--ink)' }}>{artist?.name}</span>
            <span className="t-faint">· {fmtPlays(tracks.reduce((n, t) => n + t.plays, 0))} plays</span>
          </button>
          <div className="detail-actions">
            <PlayButton playing={isThisPlaying && playing} size={52} onClick={() => void playTrack(tracks[0].id, tracks.map((t) => t.id), ctx)} />
            <div className="col">
              <span className="t-h3" style={{ fontSize: 13.5 }}>Play album</span>
              <span className="t-sub">{tracks.length} tracks · {fmtTime(tracks.reduce((n, t) => n + t.durationSec, 0))}</span>
            </div>
            <GhostButton style={{ marginLeft: 8 }} onClick={() => toggleAlbum(album.id)}>
              <IconHeart size={15} filled={saved} />
              {saved ? 'Saved' : 'Save'}
            </GhostButton>
          </div>
        </div>
      </div>

      <div className="station-tracks">
        {tracks.map((t, i) => {
          const isCurrent = currentId === t.id && isThisPlaying
          return (
            <motion.button
              key={t.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.025, 0.4), duration: 0.45 }}
              className={`station-row ${isCurrent ? 'current' : ''}`}
              onClick={() => void playTrack(t.id, tracks.map((x) => x.id), ctx)}
            >
              <span className="idx">{isCurrent ? '▶' : String(i + 1).padStart(2, '0')}</span>
              <span className="row-art"><Artwork palette={t.palette} seed={t.albumId} radius={10} /></span>
              <span className="col" style={{ gap: 1 }}>
                <span className="row-title">{t.title}</span>
                <span className="row-artist ellipsis">{t.scene}</span>
              </span>
              <span className="row-dur hidden-mobile">{fmtPlays(t.plays)} plays</span>
              <span className="row-dur">{fmtTime(t.durationSec)}</span>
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

      <div style={{ marginTop: 26 }}>
        <GhostButton onClick={() => navigate({ name: 'artist', id: album.artistId })}>
          <IconChevronLeft size={14} /> More from {artist?.name}
        </GhostButton>
      </div>
      <div style={{ height: 30 }} />
    </div>
  )
}
