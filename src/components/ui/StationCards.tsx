import { memo } from 'react'
import { motion } from 'framer-motion'
import { StationLogo } from './StationLogo'
import { PlayButton } from './Buttons'
import { IconHeart, IconPin } from './Icons'
import { useLibrary } from '../../store/library'
import { useUI } from '../../store/ui'
import type { RadioStation } from '../../services/providers/types'

/* ============================================================
   ZENRADIO-AI · STATION SURFACES
   Real stations, real branding. One visual language across the
   Explore grids, search results, player queues and station pages.
   ============================================================ */

const RISE = {
  hidden: { opacity: 0, y: 16, filter: 'blur(5px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] as const } },
}

export function stationPlace(station: Pick<RadioStation, 'state' | 'country'>): string {
  return [station.state, station.country].filter(Boolean).join(', ')
}

/**
 * Deterministic hue per station — its stable "color identity"
 * for halos, rings, tag pills and hover glows.
 */
export function stationHue(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 360
  // Skip the muddy band (yellow-green 60–100) for prettier identity colors
  return h <= 60 || h >= 100 ? h : h + 40
}

/** Grid card — the primary Explore surface. */
export const StationCard = memo(function StationCard({
  station,
  onPlay,
  active,
  delay = 0,
}: {
  station: RadioStation
  onPlay: (s: RadioStation) => void
  active?: boolean
  delay?: number
}) {
  const saved = useLibrary((s) => s.savedRadioStations.some((x) => x.id === station.id))
  const toggleStation = useLibrary((s) => s.toggleRadioStation)
  const navigate = useUI((s) => s.navigate)
  const toast = useUI((s) => s.toast)

  const place = stationPlace(station)
  const hue = stationHue(station.id)

  return (
    <motion.div
      variants={RISE}
      transition={{ delay }}
      className={`radio-card glass ${active ? 'is-active' : ''}`}
      whileHover={{ y: -4 }}
      style={{ ['--hue' as string]: String(hue) }}
    >
      <button
        className="radio-card-main"
        onClick={() => onPlay(station)}
        aria-label={`Play ${station.name}`}
      >
        <span className="radio-card-logo">
          <StationLogo station={station} size={64} radius={18} />
        </span>
        <span className="radio-card-meta">
          <span className="t-h3 ellipsis radio-card-name">{station.name}</span>
          {place && (
            <span className="t-sub ellipsis row g4 radio-card-place">
              <IconPin size={11} /> {place}
            </span>
          )}
          {station.tags.length > 0 && (
            <span className="radio-card-tags">
              {station.tags.slice(0, 2).map((t) => (
                <span key={t} className="tag-pill">{t}</span>
              ))}
              {station.bitrate ? <span className="tag-pill quiet">{station.bitrate}k</span> : null}
            </span>
          )}
        </span>
      </button>
      <span className="radio-card-actions">
        <button
          className="icon-btn sm"
          aria-label={saved ? `Remove ${station.name} from library` : `Save ${station.name}`}
          data-active={saved}
          onClick={(e) => {
            e.stopPropagation()
            toggleStation(station)
            toast({ title: saved ? 'Station removed' : 'Station saved', body: station.name, icon: 'sparkle' })
          }}
        >
          <IconHeart size={14} filled={saved} />
        </button>
        <button
          className="icon-btn sm"
          aria-label={`Open ${station.name} station page`}
          onClick={(e) => {
            e.stopPropagation()
            navigate({ name: 'radioStation', station })
          }}
        >
          <span className="dotinfo">···</span>
        </button>
        <PlayButton playing={false} size={36} onClick={() => onPlay(station)} label={`Play ${station.name}`} />
      </span>
    </motion.div>
  )
})

/** Compact row used inside the player (similar stations, dial). */
export const StationCardMini = memo(function StationCardMini({
  station,
  onPlay,
  meta,
}: {
  station: RadioStation
  onPlay: (s: RadioStation) => void
  meta?: string
}) {
  return (
    <button className="fp-queue-item" onClick={() => onPlay(station)}>
      <span className="q-logo">
        <StationLogo station={station} size={30} radius={9} />
      </span>
      <span className="col g4" style={{ minWidth: 0 }}>
        <span className="t-h3 ellipsis" style={{ fontSize: 13 }}>{station.name}</span>
        <span className="t-sub ellipsis">{meta ?? stationPlace(station) ?? station.tags[0] ?? 'Live radio'}</span>
      </span>
      <span className="t-num t-faint">LIVE</span>
    </button>
  )
})

/** Horizontal row for search results and library lists. */
export const StationRow = memo(function StationRow({
  station,
  onPlay,
  index,
}: {
  station: RadioStation
  onPlay: (s: RadioStation) => void
  index?: number
}) {
  const saved = useLibrary((s) => s.savedRadioStations.some((x) => x.id === station.id))
  const toggleStation = useLibrary((s) => s.toggleRadioStation)
  const navigate = useUI((s) => s.navigate)

  const place = stationPlace(station)
  const meta = place || (station.language ? `${station.language} radio` : station.tags[0] ?? station.codec ?? 'Live radio')

  return (
    <motion.button
      className="station-row radio"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min((index ?? 0) * 0.03, 0.4), duration: 0.4 }}
      onClick={() => onPlay(station)}
      style={{ ['--hue' as string]: String(stationHue(station.id)) }}
    >
      <span className="row-art">
        <StationLogo station={station} size={44} radius={12} />
      </span>
      <span className="col" style={{ gap: 2, minWidth: 0, textAlign: 'left' }}>
        <span className="row-title ellipsis">{station.name}</span>
        <span className="row-artist ellipsis">{meta}</span>
      </span>
      <span className="row-dur hidden-mobile ellipsis radio-row-tags">
        {station.tags.slice(0, 3).join(' · ')}
      </span>
      {station.codec && (
        <span className="row-dur hidden-mobile">
          {station.codec}
          {station.bitrate ? ` ${station.bitrate}k` : ''}
        </span>
      )}
      <span
        className="icon-btn sm"
        role="button"
        tabIndex={0}
        aria-label={saved ? 'Saved station' : 'Save station'}
        data-active={saved}
        onClick={(e) => {
          e.stopPropagation()
          toggleStation(station)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            e.stopPropagation()
            toggleStation(station)
          }
        }}
      >
        <IconHeart size={14} filled={saved} />
      </span>
      <span
        className="icon-btn sm"
        role="button"
        tabIndex={0}
        aria-label={`Open ${station.name} station page`}
        onClick={(e) => {
          e.stopPropagation()
          navigate({ name: 'radioStation', station })
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            e.stopPropagation()
            navigate({ name: 'radioStation', station })
          }
        }}
      >
        <span className="dotinfo">···</span>
      </span>
      <PlayButton playing={false} size={32} onClick={() => onPlay(station)} />
    </motion.button>
  )
})

/** Skeleton grid shown while real stations load. */
export function StationGridSkeleton({ count = 8, compact }: { count?: number; compact?: boolean }) {
  return (
    <div className={compact ? 'radio-grid compact' : 'radio-grid'} aria-hidden>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="glass skeleton-card" style={{ animationDelay: `${i * 70}ms` }}>
          <div className="sk-logo shimmer" />
          <div className="col g8 grow">
            <div className="sk-line shimmer" style={{ width: `${55 + ((i * 13) % 30)}%` }} />
            <div className="sk-line shimmer short" style={{ width: `${30 + ((i * 17) % 24)}%` }} />
          </div>
        </div>
      ))}
    </div>
  )
}
