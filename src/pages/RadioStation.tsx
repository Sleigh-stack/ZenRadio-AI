import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { WordReveal } from '../components/ui/TextReveal'
import { StationLogo, CoverArtImage } from '../components/ui/StationLogo'
import { StationCard, StationGridSkeleton } from '../components/ui/StationCards'
import { PlayButton, GhostButton } from '../components/ui/Buttons'
import { IconHeart, IconExternal, IconGlobe, IconPin, IconSignal, IconAlert } from '../components/ui/Icons'
import { usePlayer } from '../store/player'
import { useLibrary } from '../store/library'
import { useUI } from '../store/ui'
import { useStations } from '../hooks/useStations'
import { radioBrowser } from '../services/providers/radioBrowser'
import type { RadioStation } from '../services/providers/types'

/* ============================================================
   ZENRADIO-AI · RADIO STATION
   One real station, presented properly: its own branding, its
   real metadata, live status, and its actual neighbours.
   ============================================================ */

const countryFlag = (code: string): string => {
  if (!/^[A-Za-z]{2}$/.test(code)) return ''
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65))
}

export function RadioStationPage({ station }: { station: RadioStation }) {
  const current = usePlayer((s) => s.queue[s.index])
  const playing = usePlayer((s) => s.playing)
  const nowPlaying = usePlayer((s) => s.nowPlaying)
  const nowArtwork = usePlayer((s) => s.nowPlayingArtwork)
  const navigate = useUI((s) => s.navigate)
  const toast = useUI((s) => s.toast)

  const isCurrent = current?.kind === 'station' && current.station.id === station.id
  const saved = useLibrary((s) => s.savedRadioStations.some((x) => x.id === station.id))
  const toggleStation = useLibrary((s) => s.toggleRadioStation)

  const similarQuery = useMemo(
    () =>
      station.tags[0]
        ? { tags: [station.tags[0]], limit: 12, order: 'votes' as const }
        : station.countryCode
          ? { countryCode: station.countryCode, limit: 12, order: 'votes' as const }
          : null,
    [station],
  )
  const { stations: similar, loading: similarLoading } = useStations(similarQuery, 12)

  const neighbours = similar.filter((s) => s.id !== station.id).slice(0, 11)
  const flag = station.countryCode ? countryFlag(station.countryCode) : ''
  const place = [station.state, station.country].filter(Boolean).join(', ')
  const liveArtist = nowPlaying?.artist
  const liveTrack = nowPlaying?.title

  const playFrom = (s: RadioStation, list: RadioStation[]) => {
    const queue = [s, ...list.filter((x) => x.id !== s.id)]
    void usePlayer.getState().playStations(queue, 0, {
      type: 'radio',
      id: s.id,
      title: s.name,
    })
  }

  return (
    <div>
      {/* ————— Hero ————— */}
      <div className="rs-hero">
        <motion.div
          className="rs-logo-wrap"
          initial={{ opacity: 0, scale: 0.94, filter: 'blur(10px)' }}
          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        >
          {nowArtwork?.url && isCurrent ? (
            <>
              <CoverArtImage
                src={nowArtwork.url}
                eager
                className="rs-live-art"
                fallback={<StationLogo station={station} size={168} radius={34} live={isCurrent && playing} eager />}
              />
              <span className="rs-logo-chip" title={`${station.name} logo`}>
                <StationLogo station={station} size={44} radius={12} eager />
              </span>
            </>
          ) : (
            <StationLogo station={station} size={168} radius={34} live={isCurrent && playing} eager />
          )}
        </motion.div>

        <div className="rs-info">
          <div className="dh-eyebrow row g8 wrap" style={{ alignItems: 'center' }}>
            <span className="live-pip"><i /></span>
            <span>LIVE STATION{flag ? ` · ${flag}` : ''}</span>
            {!station.hls && station.codec && <span className="dim-sep">·</span>}
            {station.codec && <span>{station.codec}{station.bitrate ? ` ${station.bitrate} KBPS` : ''}</span>}
          </div>
          <WordReveal as="h1" text={station.name} className="t-hero" />
          <div className="row g10 wrap rs-meta-row">
            {place && (
              <button className="chip sm" onClick={() => station.countryCode && navigate({ name: 'country', code: station.countryCode, countryName: station.country ?? station.countryCode })}>
                <IconPin size={12} /> {place}
              </button>
            )}
            {station.language && <span className="chip sm static">{station.language}</span>}
            {station.votes > 0 && <span className="chip sm static"><IconSignal size={12} /> {station.votes.toLocaleString()} votes</span>}
          </div>

          {station.tags.length > 0 && (
            <div className="row g6 wrap" style={{ marginTop: 10 }}>
              {station.tags.slice(0, 6).map((t) => (
                <button key={t} className="tag-pill lg" onClick={() => navigate({ name: 'genre', tag: t })}>
                  {t}
                </button>
              ))}
            </div>
          )}

          <div className="detail-actions" style={{ marginTop: 18 }}>
            <PlayButton
              playing={isCurrent && playing}
              size={54}
              onClick={() => {
                if (isCurrent) void usePlayer.getState().toggle()
                else playFrom(station, neighbours)
              }}
              label={isCurrent && playing ? `Pause ${station.name}` : `Play ${station.name}`}
            />
            <div className="col g4">
              <span className="t-h3" style={{ fontSize: 13.5 }}>
                {isCurrent ? (playing ? 'On air in your room' : 'Paused') : 'Tune in'}
              </span>
              <span className="t-sub">
                {isCurrent && nowPlaying
                  ? (liveArtist ? `${liveArtist} — ${liveTrack}` : liveTrack ?? 'Live broadcast')
                  : 'Live broadcast · 24/7'}
              </span>
            </div>
            <GhostButton
              onClick={() => {
                toggleStation(station)
                toast({ title: saved ? 'Station removed' : 'Station saved', body: station.name, icon: 'sparkle' })
              }}
            >
              <IconHeart size={15} filled={saved} />
              {saved ? 'Saved' : 'Save station'}
            </GhostButton>
            {station.homepage && (
              <GhostButton onClick={() => window.open(station.homepage, '_blank', 'noopener,noreferrer')}>
                <IconExternal size={15} /> Station site
              </GhostButton>
            )}
          </div>
        </div>
      </div>

      {/* ————— On air now ————— */}
      <div className="section-head">
        <h2 className="t-h2">On the air now</h2>
        <span className="t-sub">Read live from the station's own broadcast metadata</span>
      </div>
      <div className="glass glass-tinted rs-live-panel">
        {isCurrent && nowPlaying ? (
          <div className="row g16" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
            {nowArtwork?.url ? (
              <div className="rs-np-art">
                <CoverArtImage
                  src={nowArtwork.url}
                  eager
                  className="cover-fill"
                  fallback={<StationLogo station={station} size="100%" radius={12} eager />}
                />
              </div>
            ) : (
              <div className="rs-np-art fallback">
                <IconSignal size={22} />
              </div>
            )}
            <div className="col g4 grow" style={{ minWidth: 200 }}>
              <span className="t-label" style={{ color: 'var(--gold)' }}>CURRENTLY PLAYING</span>
              <span className="t-h2" style={{ fontSize: 22 }}>{liveTrack}</span>
              <span className="t-sub">
                {liveArtist ? `${liveArtist} · ` : ''}
                identified from {nowArtwork ? 'live stream metadata' : 'the broadcast'}
              </span>
            </div>
          </div>
        ) : isCurrent ? (
          <div className="row g12" style={{ alignItems: 'center' }}>
            <span className="live-pip big"><i /></span>
            <div className="col g4">
              <span className="t-h3">Broadcasting live right now</span>
              <span className="t-sub">
                This station does not publish track metadata in a browser-readable way — no titles are invented here.
              </span>
            </div>
          </div>
        ) : (
          <div className="row g12" style={{ alignItems: 'center' }}>
            <span className="es-icon" style={{ margin: 0 }}><IconAlert size={18} /></span>
            <div className="col g4">
              <span className="t-h3">Tune in to see what's playing</span>
              <span className="t-sub">Live track identification appears here when the station publishes it.</span>
            </div>
          </div>
        )}
      </div>

      {/* ————— Neighbours ————— */}
      <div className="section-head" style={{ marginTop: 34 }}>
        <div>
          <h2 className="t-h2">Neighbouring stations</h2>
          <div className="t-sub" style={{ marginTop: 2 }}>
            {station.tags[0]
              ? `Real ${station.tags[0]} signals sharing this frequency of taste`
              : station.country
                ? `Other live signals from ${station.country}`
                : 'Related live signals'}
          </div>
        </div>
      </div>
      {similarLoading ? (
        <StationGridSkeleton count={6} compact />
      ) : neighbours.length === 0 ? (
        <div className="empty-state" style={{ padding: '26px 0' }}>
          <div className="es-icon"><IconGlobe size={20} /></div>
          <div className="t-h3">No neighbours found</div>
          <div className="t-sub">The directory has no close relatives for this signal yet.</div>
        </div>
      ) : (
        <div className="radio-grid">
          {neighbours.map((s, i) => (
            <StationCard key={s.id} station={s} onPlay={() => playFrom(s, neighbours)} delay={Math.min(i * 0.04, 0.4)} />
          ))}
        </div>
      )}

      <div style={{ height: 14 }} />
      <button className="ghost-btn" onClick={() => navigate({ name: 'explore' })}>
        ← Explore the world's radio
      </button>
      <div style={{ height: 30 }} />
    </div>
  )
}

/** Fire-and-forget preload of a station by id (used from the command palette). */
export async function preloadStation(id: string): Promise<RadioStation | null> {
  return radioBrowser.byId(id).catch(() => null)
}
