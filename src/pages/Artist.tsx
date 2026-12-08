import { motion } from 'framer-motion'
import { WordReveal } from '../components/ui/TextReveal'
import { Artwork } from '../components/ui/Artwork'
import { PlayButton, GhostButton } from '../components/ui/Buttons'
import { IconHeart } from '../components/ui/Icons'
import { usePlayer, type PlayContext } from '../store/player'
import { useLibrary } from '../store/library'
import { useUI } from '../store/ui'
import { getArtist, albumsOfArtist, tracksOfArtist } from '../data/catalog'
import { fmtPlays } from '../hooks/usePlayerClock'

/* ============================================================
   ZENRADIO-AI · ARTIST PAGE
   ============================================================ */

export function ArtistPage({ id }: { id: string }) {
  const artist = getArtist(id)
  const playTrack = usePlayer((s) => s.playTrack)
  const navigate = useUI((s) => s.navigate)
  const followed = useLibrary((s) => s.followedArtists.includes(id))
  const toggleArtist = useLibrary((s) => s.toggleArtist)

  if (!artist) {
    return (
      <div className="empty-state">
        <div className="t-h3">Artist not found</div>
        <GhostButton onClick={() => navigate({ name: 'home' })}>Back home</GhostButton>
      </div>
    )
  }

  const albums = albumsOfArtist(artist.id)
  const topTracks = tracksOfArtist(artist.id).sort((a, b) => b.plays - a.plays).slice(0, 6)
  const ctx: PlayContext = { type: 'artist', id: artist.id, title: artist.name, palette: artist.palette }

  return (
    <div>
      <div className="detail-hero">
        <Artwork palette={artist.palette} seed={artist.id} radius={20} />
        <div>
          <div className="dh-eyebrow">
            {artist.genres.join(' · ')} · {artist.era} · {fmtPlays(artist.monthlyListeners)} monthly listeners
          </div>
          <WordReveal as="h1" text={artist.name} className="t-hero" />
          <p className="t-h3 t-dim" style={{ fontWeight: 480 }}>{artist.tagline}</p>
          <p className="t-body t-dim t-pretty dh-desc" style={{ marginTop: 10 }}>{artist.bio}</p>
          <div className="detail-actions">
            <PlayButton
              playing={false}
              size={52}
              onClick={() => void playTrack(topTracks[0].id, topTracks.map((t) => t.id), ctx)}
            />
            <div className="col">
              <span className="t-h3" style={{ fontSize: 13.5 }}>Play top tracks</span>
              <span className="t-sub">{albums.length} releases · {artist.genres[0]}</span>
            </div>
            <GhostButton style={{ marginLeft: 8 }} onClick={() => toggleArtist(artist.id)}>
              <IconHeart size={15} filled={followed} />
              {followed ? 'Following' : 'Follow'}
            </GhostButton>
          </div>
        </div>
      </div>

      <div className="section-head"><h2 className="t-h2">Albums & singles</h2></div>
      <motion.div className="hrow card-2x" initial="hidden" whileInView="show" viewport={{ once: true }} variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05 } } }}>
        {albums.map((a) => (
          <motion.button
            key={a.id}
            className="track-card glass-int"
            variants={{ hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { duration: 0.5 } } }}
            onClick={() => navigate({ name: 'album', id: a.id })}
          >
            <Artwork palette={a.palette} seed={a.id} radius={16} />
            <span className="track-meta">
              <span className="t-h3">{a.title}</span>
              <span className="t-sub">{a.year} · {a.trackIds.length} tracks</span>
            </span>
          </motion.button>
        ))}
      </motion.div>

      <div className="section-head"><h2 className="t-h2">Top tracks</h2></div>
      <div className="search-col">
        {topTracks.map((t, i) => (
          <button
            key={t.id}
            className="search-track-row"
            onClick={() => void playTrack(t.id, topTracks.map((x) => x.id), ctx)}
          >
            <span className="idx t-num t-faint" style={{ width: 24, textAlign: 'center' }}>{i + 1}</span>
            <span className="st-artwork"><Artwork palette={t.palette} seed={t.albumId} radius={10} /></span>
            <span className="col g4" style={{ textAlign: 'left', minWidth: 0 }}>
              <span className="t-h3 ellipsis">{t.title}</span>
              <span className="t-sub ellipsis">{t.scene}</span>
            </span>
            <span className="t-num t-faint hidden-mobile">{fmtPlays(t.plays)}</span>
            <PlayButton playing={false} size={32} onClick={() => void playTrack(t.id, topTracks.map((x) => x.id), ctx)} />
          </button>
        ))}
      </div>
      <div style={{ height: 40 }} />
    </div>
  )
}
