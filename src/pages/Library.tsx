import { motion } from 'framer-motion'
import { WordReveal } from '../components/ui/TextReveal'
import { Artwork } from '../components/ui/Artwork'
import { PlayButton, GhostButton } from '../components/ui/Buttons'
import { IconHeart, IconClock, IconLibrary, IconSignal } from '../components/ui/Icons'
import { StationRow, stationPlace } from '../components/ui/StationCards'
import { StationLogo } from '../components/ui/StationLogo'
import { usePlayer, itemStation } from '../store/player'
import { useLibrary } from '../store/library'
import { useUI } from '../store/ui'
import { getTrack, getArtist, getAlbum } from '../data/catalog'
import type { Track } from '../lib/types'
import { fmtAgo, fmtTime } from '../hooks/usePlayerClock'

/* ============================================================
   ZENRADIO-AI · LIBRARY
   ============================================================ */

export function LibraryPage() {
  const liked = useLibrary((s) => s.likedTracks)
  const savedAlbums = useLibrary((s) => s.savedAlbums)
  const followedArtists = useLibrary((s) => s.followedArtists)
  const history = useLibrary((s) => s.history)
  const savedStations = useLibrary((s) => s.savedRadioStations)
  const radioHistory = useLibrary((s) => s.radioHistory)
  const clearRadioHistory = useLibrary((s) => s.clearRadioHistory)
  const playTrack = usePlayer((s) => s.playTrack)
  const playStations = usePlayer((s) => s.playStations)
  const currentStation = usePlayer((s) => itemStation(s.queue[s.index]))
  const navigate = useUI((s) => s.navigate)

  const playSaved = (index: number) => {
    if (savedStations.length === 0) return
    void playStations(savedStations, index, { type: 'library', id: 'saved-stations', title: 'Saved stations' })
  }

  const likedTracks = liked.map((id) => getTrack(id)).filter(Boolean) as NonNullable<ReturnType<typeof getTrack>>[]

  const playLiked = () => {
    if (likedTracks.length === 0) return
    void playTrack(likedTracks[0].id, likedTracks.map((t) => t.id), {
      type: 'library',
      id: 'liked',
      title: 'Liked songs',
      palette: likedTracks[0].palette,
    })
  }

  return (
    <div>
      <div className="page-hero">
        <WordReveal as="h1" text="Your Library" className="t-hero" />
        <p className="t-body t-dim t-pretty" style={{ maxWidth: 480 }}>
          Everything you have kept — live stations from around the world and the Engine compositions you liked.
        </p>
      </div>

      <div className="lib-sections">
        {/* Saved live stations */}
        <section>
          <div className="section-head">
            <h2 className="t-h2">
              <IconSignal size={14} style={{ verticalAlign: '-2px', marginRight: 6, color: 'var(--gold)' }} />
              Saved stations · {savedStations.length}
            </h2>
            {savedStations.length > 0 && (
              <button className="more-link" onClick={() => playSaved(0)}>Play the dial</button>
            )}
          </div>
          {savedStations.length === 0 ? (
            <div className="empty-state glass" style={{ borderRadius: 20, padding: '40px 20px' }}>
              <div className="es-icon"><IconSignal size={20} /></div>
              <div className="t-h3">No stations kept yet</div>
              <div className="t-sub t-pretty" style={{ maxWidth: 320 }}>
                Tap the heart on any live station and it lands here, ready to play.
              </div>
              <GhostButton onClick={() => navigate({ name: 'explore' })}>Explore the world</GhostButton>
            </div>
          ) : (
            <div className="search-col">
              {savedStations.map((s, i) => (
                <StationRow
                  key={s.id}
                  station={s}
                  index={i}
                  onPlay={() => playSaved(i)}
                />
              ))}
            </div>
          )}

          {/* Recently on your dial */}
          <div className="section-head">
            <h2 className="t-h2">
              <IconClock size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
              Recently on your dial
            </h2>
            {radioHistory.length > 0 && (
              <button className="more-link" onClick={clearRadioHistory}>Clear</button>
            )}
          </div>
          {radioHistory.length === 0 ? (
            <div className="t-sub" style={{ padding: '4px 10px' }}>
              The stations you tune into will appear here.
            </div>
          ) : (
            <div className="search-col">
              {radioHistory.slice(0, 10).map((h, i) => (
                <motion.button
                  key={`${h.station.id}-${h.at}`}
                  className="station-row radio"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i * 0.03, 0.3), duration: 0.4 }}
                  onClick={() => void playStations([h.station], 0, { type: 'library', id: 'radio-history', title: 'Recently on your dial' })}
                >
                  <span className="row-art">
                    <StationLogo station={h.station} size={44} radius={12} live={currentStation?.id === h.station.id} />
                  </span>
                  <span className="col" style={{ gap: 2, minWidth: 0, textAlign: 'left' }}>
                    <span className="row-title ellipsis">{h.station.name}</span>
                    <span className="row-artist ellipsis">
                      {stationPlace(h.station) || h.station.tags[0] || 'Live radio'} · {fmtAgo(h.at)}
                    </span>
                  </span>
                  <span className="row-dur hidden-mobile ellipsis radio-row-tags">
                    {h.station.tags.slice(0, 3).join(' · ')}
                  </span>
                  <PlayButton playing={currentStation?.id === h.station.id} size={32} onClick={() => void playStations([h.station], 0, { type: 'library', id: 'radio-history', title: 'Recently on your dial' })} />
                </motion.button>
              ))}
            </div>
          )}
        </section>

        {/* Liked songs */}
        <section>
          <div className="section-head">
            <h2 className="t-h2">
              <IconHeart size={15} style={{ verticalAlign: '-2px', marginRight: 6, color: 'var(--gold)' }} />
              Liked songs · {likedTracks.length}
            </h2>
            {likedTracks.length > 0 && <button className="more-link" onClick={playLiked}>Play all</button>}
          </div>
          {likedTracks.length === 0 ? (
            <div className="empty-state glass" style={{ borderRadius: 20, padding: '40px 20px' }}>
              <div className="es-icon"><IconHeart size={20} /></div>
              <div className="t-h3">Nothing liked yet</div>
              <div className="t-sub t-pretty" style={{ maxWidth: 300 }}>
                Tap the heart anywhere — the Engine learns from every keep.
              </div>
            </div>
          ) : (
            <div className="search-col">
              {likedTracks.map((t: Track) => (
                <button
                  key={t.id}
                  className="search-track-row"
                  onClick={() => void playTrack(t.id, likedTracks.map((x) => x.id), { type: 'library', id: 'liked', title: 'Liked songs', palette: t.palette })}
                >
                  <span className="st-artwork"><Artwork palette={t.palette} seed={t.albumId} radius={10} /></span>
                  <span className="col g4" style={{ textAlign: 'left', minWidth: 0 }}>
                    <span className="t-h3 ellipsis">{t.title}</span>
                    <span className="t-sub ellipsis">{getArtist(t.artistId)?.name}</span>
                  </span>
                  <span className="t-num t-faint hidden-mobile">{fmtTime(t.durationSec)}</span>
                  <PlayButton playing={false} size={32} onClick={() => void playTrack(t.id, likedTracks.map((x) => x.id), { type: 'library', id: 'liked', title: 'Liked songs', palette: t.palette })} />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Saved albums & artists */}
        <section>
          <div className="section-head">
            <h2 className="t-h2">Saved & followed</h2>
          </div>
          {savedAlbums.length === 0 && followedArtists.length === 0 ? (
            <div className="empty-state glass" style={{ borderRadius: 20, padding: '40px 20px' }}>
              <div className="es-icon"><IconLibrary size={20} /></div>
              <div className="t-h3">A shelf waiting to fill</div>
              <div className="t-sub t-pretty" style={{ maxWidth: 300 }}>
                Save albums and follow artists as you explore — they live here.
              </div>
              <GhostButton onClick={() => navigate({ name: 'discover' })}>Start exploring</GhostButton>
            </div>
          ) : (
            <div className="col g10">
              {savedAlbums.map((aid) => {
                const a = getAlbum(aid)
                if (!a) return null
                return (
                  <button key={aid} className="feature-cell" onClick={() => navigate({ name: 'album', id: aid })}>
                    <Artwork palette={a.palette} seed={a.id} size={46} radius={11} />
                    <span className="fc-meta grow">
                      <span className="t-h3 ellipsis">{a.title}</span>
                      <span className="t-sub ellipsis">{getArtist(a.artistId)?.name} · {a.year}</span>
                    </span>
                  </button>
                )
              })}
              {followedArtists.map((arid) => {
                const ar = getArtist(arid)
                if (!ar) return null
                return (
                  <button key={arid} className="feature-cell" onClick={() => navigate({ name: 'artist', id: arid })}>
                    <Artwork palette={ar.palette} seed={ar.id} size={46} radius={999} />
                    <span className="fc-meta grow">
                      <span className="t-h3 ellipsis">{ar.name}</span>
                      <span className="t-sub ellipsis">{ar.tagline}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          )}

          {/* History */}
          <div className="section-head">
            <h2 className="t-h2">
              <IconClock size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
              Recently played
            </h2>
          </div>
          {history.length === 0 ? (
            <div className="t-sub" style={{ padding: '4px 10px' }}>Your first play lands here.</div>
          ) : (
            <div className="search-col">
              {history.slice(0, 8).map((h) => {
                const t = getTrack(h.trackId)
                if (!t) return null
                return (
                  <button
                    key={h.trackId}
                    className="search-track-row"
                    onClick={() => void playTrack(t.id, [t.id], { type: 'library', id: 'history', title: h.contextTitle })}
                  >
                    <span className="st-artwork"><Artwork palette={t.palette} seed={t.albumId} radius={10} /></span>
                    <span className="col g4" style={{ textAlign: 'left', minWidth: 0 }}>
                      <span className="t-h3 ellipsis">{t.title}</span>
                      <span className="t-sub ellipsis">{h.contextTitle} · {fmtAgo(h.at)}</span>
                    </span>
                    <span className="t-num t-faint hidden-mobile">{fmtTime(t.durationSec)}</span>
                    <PlayButton playing={false} size={32} onClick={() => void playTrack(t.id, [t.id], { type: 'library', id: 'history', title: h.contextTitle })} />
                  </button>
                )
              })}
            </div>
          )}
        </section>
      </div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} style={{ height: 40 }} />
    </div>
  )
}
