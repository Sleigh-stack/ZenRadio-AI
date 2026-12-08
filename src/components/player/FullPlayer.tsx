import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { usePlayer, itemStation, itemTrackId, type PlayContext } from '../../store/player'
import { useUI } from '../../store/ui'
import { useLibrary } from '../../store/library'
import { usePlayerClock, fmtTime } from '../../hooks/usePlayerClock'
import { useLiveBadge } from '../../hooks/useLiveBadge'
import { getTrack, getArtist, getAlbum, STATIONS } from '../../data/catalog'
import { composeSimilar, composeFromPrompt, stationSequence } from '../../services/ai'
import { radioBrowser } from '../../services/providers/radioBrowser'
import type { RadioStation } from '../../services/providers/types'
import { Artwork } from '../ui/Artwork'
import { StationLogo, CoverArtImage } from '../ui/StationLogo'
import { StationCardMini } from '../ui/StationCards'
import { PlayButton, GhostButton } from '../ui/Buttons'
import { Slider } from '../ui/Slider'
import { SwapText } from '../ui/TextReveal'
import { Visualizer } from '../ui/Visualizer'
import {
  IconNext, IconPrev, IconChevronDown, IconHeart, IconShuffle, IconRepeat, IconRepeatOne,
  IconSparkle, IconDice, IconQueue, IconRadio, IconExternal, IconGlobe,
} from '../ui/Icons'
import { IdentifyButton, IdentifyPanel } from './Identify'
import type { AIMoodResult } from '../../lib/types'

/* ============================================================
   ZENRADIO-AI · FULL PLAYER
   The immersive room. Two worlds share one stage:
     · Engine compositions — generative covers, queues, AI sets
     · Live global radio — real artwork, station identity, dial
   ============================================================ */

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1]

export function FullPlayer() {
  const queue = usePlayer((s) => s.queue)
  const index = usePlayer((s) => s.index)
  const playing = usePlayer((s) => s.playing)
  const loading = usePlayer((s) => s.loading)
  const error = usePlayer((s) => s.error)
  const context = usePlayer((s) => s.context)
  const shuffle = usePlayer((s) => s.shuffle)
  const repeat = usePlayer((s) => s.repeat)
  const nowPlaying = usePlayer((s) => s.nowPlaying)
  const nowPlayingArtwork = usePlayer((s) => s.nowPlayingArtwork)
  const jumpTo = usePlayer((s) => s.jumpTo)
  const next = usePlayer((s) => s.next)
  const prev = usePlayer((s) => s.prev)
  const seek = usePlayer((s) => s.seek)
  const toggle = usePlayer((s) => s.toggle)
  const toggleShuffle = usePlayer((s) => s.toggleShuffle)
  const cycleRepeat = usePlayer((s) => s.cycleRepeat)
  const playTrack = usePlayer((s) => s.playTrack)
  const playStations = usePlayer((s) => s.playStations)
  const setFull = useUI((s) => s.setFullPlayer)
  const navigate = useUI((s) => s.navigate)
  const toast = useUI((s) => s.toast)

  const current = queue[index]
  const track = current?.kind === 'engine' ? getTrack(current.trackId) : undefined
  const station = itemStation(current)
  const legacyStation = !station && context?.type === 'station' ? STATIONS.find((x) => x.id === context.id) : undefined

  const savedStation = useLibrary((s) => (station ? s.savedRadioStations.some((x) => x.id === station.id) : false))
  const toggleRadioStation = useLibrary((s) => s.toggleRadioStation)
  const liked = useLibrary((s) => (track ? s.likedTracks.includes(track.id) : false))
  const toggleLike = useLibrary((s) => s.toggleLike)

  const clock = usePlayerClock()
  const liveElapsed = useLiveBadge(station?.id ?? null, playing)

  const dur = track?.durationSec ?? 0
  const frac = dur > 0 ? Math.min(1, clock.playhead / dur) : 0
  const artist = track ? getArtist(track.artistId) : undefined
  const album = track ? getAlbum(track.albumId) : undefined

  const [tab, setTab] = useState<'queue' | 'related'>('queue')
  const [related, setRelated] = useState<AIMoodResult | null>(null)
  const [relatedBusy, setRelatedBusy] = useState(false)
  const [similar, setSimilar] = useState<RadioStation[]>([])
  const [similarBusy, setSimilarBusy] = useState(false)

  const palette =
    track?.palette ??
    context?.palette ?? {
      primary: [110, 118, 140] as [number, number, number],
      secondary: [160, 162, 172] as [number, number, number],
      deep: [38, 42, 56] as [number, number, number],
      angle: 205,
    }

  const liveTitle = nowPlaying
    ? nowPlaying.artist
      ? `${nowPlaying.artist} — ${nowPlaying.title}`
      : nowPlaying.title
    : ''

  /* ————— Engine "related" sessions ————— */
  useEffect(() => {
    if (tab !== 'related' || !track) return
    setRelatedBusy(true)
    const t = window.setTimeout(() => {
      setRelated(composeSimilar(track.id, 10))
      setRelatedBusy(false)
    }, 380)
    return () => window.clearTimeout(t)
  }, [tab, track?.id, track])

  /* ————— Live station neighbours (real directory data) ————— */
  useEffect(() => {
    if (tab !== 'related' || !station) return
    let alive = true
    setSimilarBusy(true)
    void radioBrowser
      .similar(station, 12)
      .then((list) => {
        if (!alive) return
        setSimilar(list)
      })
      .catch(() => undefined)
      .finally(() => alive && setSimilarBusy(false))
    return () => {
      alive = false
    }
  }, [tab, station?.id, station])

  const upNext = useMemo(() => {
    if (context?.type === 'station' && !station) {
      return STATIONS.filter((s) => s.id !== context.id).slice(0, 6)
    }
    return []
  }, [context?.type, context?.id, station])

  const runAIAction = (kind: 'more' | 'energy' | 'calm') => {
    if (!track) return
    setRelatedBusy(true)
    setTab('related')
    const t = window.setTimeout(() => {
      let res: AIMoodResult
      if (kind === 'more') res = composeSimilar(track.id, 10)
      else {
        const prompt =
          kind === 'energy'
            ? `more energetic like ${artist?.name ?? 'this'}`
            : `calmer softer like ${artist?.name ?? 'this'}`
        res = composeFromPrompt(prompt)
      }
      setRelated(res)
      setRelatedBusy(false)
      toast({
        title: kind === 'more' ? 'Derived from this track' : kind === 'energy' ? 'Tilted the energy up' : 'Tilted the calm up',
        body: 'Open the session on Discover to keep it.',
        icon: 'sparkle',
      })
    }, 380)
    return () => window.clearTimeout(t)
  }

  const replaceQueueWith = (res: AIMoodResult) => {
    if (res.trackIds.length === 0) return
    const ctx: PlayContext = { type: 'ai', id: res.title, title: res.title, palette: res.palette }
    void playTrack(res.trackIds[0], res.trackIds, ctx)
  }

  const playSimilar = (s: RadioStation) => {
    void playStations([s], 0, { type: 'radio', id: s.id, title: s.name })
    setTab('queue')
  }

  return (
    <motion.div
      className="full-player"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      role="dialog"
      aria-label="Full player"
    >
      <div className="fp-bg" />

      {/* ————— Top bar ————— */}
      <div className="fp-topbar">
        <button className="icon-btn" onClick={() => setFull(false)} aria-label="Minimize player">
          <IconChevronDown size={18} />
        </button>
        <div className="col center g4" style={{ textAlign: 'center' }}>
          <span className="t-label">
            {station ? (
              <span className="row g6 center" style={{ justifyContent: 'center' }}>
                <span className="live-pip"><i /></span> LIVE STATION
              </span>
            ) : (
              context?.title?.toUpperCase() ?? 'ZENRADIO-AI'
            )}
          </span>
          {station ? (
            <SwapText text={liveTitle || [station.country, station.language].filter(Boolean).join(' · ') || 'Live radio'} className="t-sub" />
          ) : legacyStation ? (
            <SwapText text={legacyStation.tagline} className="t-sub" />
          ) : null}
        </div>
        <div className="row g8">
          {station && (
            <button
              className="icon-btn"
              onClick={() => {
                setFull(false)
                navigate({ name: 'radioStation', station })
              }}
              aria-label="Open station page"
            >
              <IconRadio size={17} />
            </button>
          )}
          {legacyStation && (
            <button className="icon-btn" onClick={() => { setFull(false); navigate({ name: 'station', id: legacyStation.id }) }} aria-label="Open station page">
              <IconRadio size={17} />
            </button>
          )}
          {station && (
            <button
              className="icon-btn"
              data-active={savedStation}
              onClick={() => {
                toggleRadioStation(station)
                toast({ title: savedStation ? 'Station removed' : 'Station saved', body: station.name, icon: 'sparkle' })
              }}
              aria-label={savedStation ? 'Remove station from library' : 'Save station to library'}
            >
              <IconHeart size={17} filled={savedStation} />
            </button>
          )}
          {track && (
            <button
              className="icon-btn"
              onClick={() => { toggleLike(track.id); toast({ title: liked ? 'Removed from Liked' : 'Saved to Liked songs', icon: 'sparkle' }) }}
              aria-label="Like track"
              data-active={liked}
            >
              <IconHeart size={17} filled={liked} />
            </button>
          )}
        </div>
      </div>

      {/* ————— Main grid ————— */}
      <div className="fp-grid">
        <div className="fp-left">
          <motion.div layoutId={station ? 'fp-station-art' : 'fp-artwork'} className={`fp-artwork ${playing ? 'floating' : ''}`} transition={{ type: 'spring', stiffness: 200, damping: 26 }}>
            {station ? (
              nowPlayingArtwork?.url ? (
                <motion.div
                  key="cover"
                  className="fp-cover-shell"
                  initial={{ opacity: 0, scale: 0.97, filter: 'blur(10px)' }}
                  animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                  transition={{ duration: 0.7, ease: EASE }}
                >
                  <CoverArtImage
                    src={nowPlayingArtwork.url}
                    eager
                    className="cover-fill"
                    fallback={<StationLogo station={station} size="100%" radius={24} eager />}
                  />
                </motion.div>
              ) : (
                <StationLogo station={station} size="100%" radius={24} eager />
              )
            ) : (
              <Artwork palette={palette} seed={track?.albumId ?? context?.id ?? 'ambient'} radius={24} />
            )}
          </motion.div>

          <div className="fp-track-info">
            <AnimatePresence mode="wait">
              <motion.h1
                key={station ? `st:${station.id}:${nowPlaying?.raw ?? 'live'}` : (track?.id ?? 'none')}
                initial={{ opacity: 0, y: 18, filter: 'blur(8px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -14, filter: 'blur(8px)' }}
                transition={{ duration: 0.5, ease: EASE }}
                className="t-hero"
                style={{ fontSize: 'clamp(24px, 3.1vw, 42px)' }}
              >
                {station ? nowPlaying?.title ?? station.name : track?.title ?? 'Nothing playing'}
              </motion.h1>
            </AnimatePresence>
            <div className="row g10 center wrap" style={{ justifyContent: 'center' }}>
              {station ? (
                <>
                  {nowPlaying?.artist && <span className="t-h3 t-dim">{nowPlaying.artist}</span>}
                  {nowPlaying?.artist && <span className="t-sub">·</span>}
                  <button className="t-sub" onClick={() => { setFull(false); navigate({ name: 'radioStation', station }) }}>
                    {station.name}
                  </button>
                  {station.country && <span className="t-sub">· {station.state ? `${station.state}, ` : ''}{station.country}</span>}
                </>
              ) : (
                <>
                  {artist && (
                    <button className="t-h3 t-dim" onClick={() => { navigate({ name: 'artist', id: artist.id }); setFull(false) }}>
                      {artist.name}
                    </button>
                  )}
                  {album && (
                    <button className="t-sub" onClick={() => { navigate({ name: 'album', id: album.id }); setFull(false) }}>
                      · {album.title} · {album.year}
                    </button>
                  )}
                </>
              )}
            </div>
            {station ? (
              <div className="row g8 center wrap fp-station-chips">
                {station.tags.slice(0, 4).map((tag) => (
                  <button
                    key={tag}
                    className="chip sm"
                    onClick={() => { setFull(false); navigate({ name: 'genre', tag }) }}
                  >
                    {tag}
                  </button>
                ))}
                {station.language && <span className="chip sm static">{station.language}</span>}
                {station.codec && (
                  <span className="chip sm static">
                    {station.codec}
                    {station.bitrate ? ` · ${station.bitrate}k` : ''}
                  </span>
                )}
              </div>
            ) : (
              track && <p className="t-sub t-faint t-pretty" style={{ textAlign: 'center', maxWidth: 420 }}>{track.scene}</p>
            )}
          </div>

          {/* Progress / live row */}
          {station ? (
            <div className="fp-live-row">
              {playing && <span className="live-pip big"><i /></span>}
              <div className="col g2" style={{ textAlign: 'left' }}>
                <span className="t-label" style={playing ? { color: 'var(--gold)' } : undefined}>
                  {playing ? 'ON AIR NOW' : loading ? 'TUNING THE SIGNAL' : 'OFF AIR'}
                </span>
                <span className="t-sub">
                  {!playing
                    ? (error ?? 'Press play to rejoin the broadcast')
                    : nowPlayingArtwork
                      ? 'Track identified from station metadata'
                      : 'Broadcasting live — track ID not published by this station'}
                </span>
              </div>
              {playing && <span className="t-num t-faint" style={{ marginLeft: 'auto' }}>{fmtTime(liveElapsed)} listening</span>}
            </div>
          ) : (
            <div className="fp-progress-row">
              <span className="t-num t-faint">{fmtTime(clock.playhead)}</span>
              <Slider value={frac} onChange={() => {}} onCommit={(v) => seek(v * dur)} ariaLabel="Seek" height={5} color="rgba(248,230,192,0.85)" />
              <span className="t-num t-faint">{fmtTime(dur)}</span>
            </div>
          )}

          {/* Transport */}
          <div className="fp-controls-row">
            <IdentifyButton size="lg" />
            <button className="icon-btn" data-active={shuffle} onClick={toggleShuffle} aria-label="Shuffle">
              <IconShuffle size={17} />
            </button>
            <button className="icon-btn" onClick={() => void prev()} aria-label="Previous track">
              <IconPrev size={20} />
            </button>
            <PlayButton playing={playing} loading={loading} size={62} onClick={() => void toggle()} />
            <button className="icon-btn" onClick={() => void next()} aria-label="Next track">
              <IconNext size={20} />
            </button>
            <button className="icon-btn" data-active={repeat !== 'off'} onClick={cycleRepeat} aria-label={`Repeat: ${repeat}`}>
              {repeat === 'one' ? <IconRepeatOne size={17} /> : <IconRepeat size={17} />}
            </button>
          </div>

          {/* Recognition result — surfaced right above the dial */}
          <IdentifyPanel />

          {!station && (
            <div style={{ width: 'min(460px, 82vw)', opacity: 0.75 }}>
              <Visualizer height={38} color="rgba(248,230,192,0.55)" />
            </div>
          )}
        </div>

        {/* ————— Right column: tabs ————— */}
        <div className="fp-right">
          <div className="row g8" style={{ flexShrink: 0 }}>
            <button className="chip" data-active={tab === 'queue'} onClick={() => setTab('queue')}>
              <IconQueue size={14} /> Up next · {Math.max(0, queue.length - index - 1)}
            </button>
            <button className="chip" data-active={tab === 'related'} onClick={() => setTab('related')}>
              <IconSparkle size={14} /> {station ? 'Similar stations' : 'The Engine suggests'}
            </button>
          </div>

          {/* Engine AI actions */}
          {track && (
            <div className="fp-ai-actions" style={{ flexShrink: 0 }}>
              <GhostButton onClick={() => runAIAction('more')}><IconSparkle size={14} /> More like this</GhostButton>
              <GhostButton onClick={() => runAIAction('energy')}><IconDice size={14} /> Energy +</GhostButton>
              <GhostButton onClick={() => runAIAction('calm')}><IconDice size={14} /> Calm −</GhostButton>
              {related && (
                <GhostButton onClick={() => replaceQueueWith(related)}>
                  <IconQueue size={14} /> Play this set
                </GhostButton>
              )}
            </div>
          )}

          {/* Station quick actions */}
          {station && (
            <div className="fp-ai-actions" style={{ flexShrink: 0 }}>
              {station.homepage && (
                <GhostButton onClick={() => window.open(station.homepage, '_blank', 'noopener,noreferrer')}>
                  <IconExternal size={14} /> Station site
                </GhostButton>
              )}
              <GhostButton onClick={() => { setFull(false); navigate({ name: 'radioStation', station }) }}>
                <IconGlobe size={14} /> Station page
              </GhostButton>
              {station.countryCode && (
                <GhostButton onClick={() => { setFull(false); navigate({ name: 'country', code: station.countryCode!, countryName: station.country ?? station.countryCode! }) }}>
                  <IconGlobe size={14} /> More from {station.countryCode}
                </GhostButton>
              )}
            </div>
          )}

          {/* Tab content */}
          <div className="fp-queue">
            <AnimatePresence mode="wait">
              {tab === 'queue' ? (
                <motion.div key="queue" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }} className="col g4">
                  {queue.length === 0 && (
                    <div className="empty-state" style={{ padding: '30px 10px' }}>
                      <div className="es-icon"><IconQueue size={20} /></div>
                      <div className="t-sub">The queue is a quiet place right now.</div>
                    </div>
                  )}
                  {queue.slice(Math.max(0, index), index + 14).map((qi, off) => {
                    const i = Math.max(0, index) + off
                    const isCurrent = i === index
                    if (qi.kind === 'station') {
                      const st = qi.station
                      return (
                        <button key={`${st.id}-${i}`} className={`fp-queue-item ${isCurrent ? 'current' : ''}`} onClick={() => void jumpTo(i)}>
                          <span className="q-idx">{isCurrent ? '▶' : String(i - index + 1)}</span>
                          <span className="q-logo">
                            <StationLogo station={st} size={30} radius={9} />
                          </span>
                          <span className="col g4" style={{ minWidth: 0 }}>
                            <span className="t-h3 ellipsis" style={{ fontSize: 13 }}>{st.name}</span>
                            <span className="t-sub ellipsis">{[st.country, st.tags[0]].filter(Boolean).join(' · ') || 'Live radio'}</span>
                          </span>
                          <span className="t-num t-faint">LIVE</span>
                        </button>
                      )
                    }
                    const t = getTrack(qi.trackId)
                    if (!t) return null
                    return (
                      <button key={`${qi.trackId}-${i}`} className={`fp-queue-item ${isCurrent ? 'current' : ''}`} onClick={() => void jumpTo(i)}>
                        <span className="q-idx">{isCurrent ? '▶' : String(i - index + 1)}</span>
                        <span className="q-logo">
                          <Artwork palette={t.palette} seed={t.albumId} size={30} radius={9} />
                        </span>
                        <span className="col g4" style={{ minWidth: 0 }}>
                          <span className="t-h3 ellipsis" style={{ fontSize: 13 }}>{t.title}</span>
                          <span className="t-sub ellipsis">{getArtist(t.artistId)?.name} · {getAlbum(t.albumId)?.title}</span>
                        </span>
                        <span className="t-num t-faint">{fmtTime(t.durationSec)}</span>
                      </button>
                    )
                  })}

                  {upNext.length > 0 && (
                    <>
                      <div className="t-label" style={{ padding: '14px 10px 4px' }}>Nearby on the dial</div>
                      {upNext.map((st) => (
                        <button
                          key={st.id}
                          className="fp-queue-item"
                          onClick={() => {
                            const seq = stationSequence(st.matchTags, Date.now() % 100000)
                            void playTrack(seq[0], seq, { type: 'station', id: st.id, title: st.name, palette: st.palette })
                          }}
                        >
                          <span className="q-idx"><IconRadio size={13} /></span>
                          <span className="q-logo"><Artwork palette={st.palette} seed={st.id} size={30} radius={9} /></span>
                          <span className="col g4" style={{ minWidth: 0 }}>
                            <span className="t-h3 ellipsis" style={{ fontSize: 13 }}>{st.name}</span>
                            <span className="t-sub ellipsis">{st.tagline}</span>
                          </span>
                          <span className="t-num t-faint">LIVE</span>
                        </button>
                      ))}
                    </>
                  )}
                </motion.div>
              ) : (
                <motion.div key="related" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3 }} className="col g4">
                  {/* Live station branch */}
                  {station && (
                    <>
                      {similarBusy && (
                        <div className="col g10 center" style={{ padding: '36px 0' }}>
                          <div className="orbit"><i /></div>
                          <span className="t-sub">Searching the world for neighbours…</span>
                        </div>
                      )}
                      {!similarBusy && similar.length === 0 && (
                        <div className="empty-state" style={{ padding: '30px 10px' }}>
                          <div className="es-icon"><IconGlobe size={20} /></div>
                          <div className="t-sub">No close neighbours found for this signal yet.</div>
                        </div>
                      )}
                      {!similarBusy &&
                        similar.map((s) => <StationCardMini key={s.id} station={s} onPlay={() => playSimilar(s)} />)}
                    </>
                  )}

                  {/* Engine branch */}
                  {!station && (
                    <>
                      {relatedBusy && (
                        <div className="col g10 center" style={{ padding: '36px 0' }}>
                          <div className="ai-thinking" style={{ padding: 0 }}>
                            <div className="orbit"><i /></div>
                          </div>
                          <span className="t-sub">Listening between the lines…</span>
                        </div>
                      )}
                      {!relatedBusy && related && (
                        <>
                          <div style={{ padding: '6px 10px 10px' }}>
                            <div className="t-h3">{related.title}</div>
                            <p className="t-sub t-pretty">{related.narrative}</p>
                          </div>
                          {related.trackIds.map((tid) => {
                            const t = getTrack(tid)
                            if (!t) return null
                            return (
                              <button key={tid} className="fp-queue-item" onClick={() => replaceQueueWith({ ...related, trackIds: [tid] })}>
                                <span className="q-idx"><Artwork palette={t.palette} seed={t.albumId} size={26} radius={8} /></span>
                                <span className="col g4" style={{ minWidth: 0 }}>
                                  <span className="t-h3 ellipsis" style={{ fontSize: 13 }}>{t.title}</span>
                                  <span className="t-sub ellipsis">{getArtist(t.artistId)?.name}</span>
                                </span>
                                <span className="t-num t-faint">{fmtTime(t.durationSec)}</span>
                              </button>
                            )
                          })}
                        </>
                      )}
                      {!relatedBusy && !related && (
                        <div className="empty-state" style={{ padding: '30px 10px' }}>
                          <div className="es-icon"><IconSparkle size={20} /></div>
                          <div className="t-sub">Play a track, then ask for more.</div>
                        </div>
                      )}
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {queue.length > 1 && tab === 'queue' && itemTrackId(queue[index]) && (
            <GhostButton
              style={{ flexShrink: 0, alignSelf: 'flex-start' }}
              onClick={() => {
                usePlayer.setState({ queue: queue.slice(0, index + 1) })
                toast({ title: 'Queue cleared beyond current track', icon: 'info' })
              }}
            >
              Clear upcoming
            </GhostButton>
          )}
        </div>
      </div>

      <div />
    </motion.div>
  )
}
