import { motion, AnimatePresence } from 'framer-motion'
import type { ReactNode } from 'react'
import { IconPlay, IconPause } from './Icons'

/* ============================================================
   ZENRADIO-AI · BUTTONS
   Gold glass primary button + ghost button, spring press.
   ============================================================ */

const spring = { type: 'spring' as const, stiffness: 500, damping: 28 }

export function PlayButton({
  playing,
  onClick,
  size = 52,
  color,
  glow = true,
  className,
  label,
  loading = false,
}: {
  playing: boolean
  onClick: () => void
  size?: number
  color?: string
  glow?: boolean
  className?: string
  label?: string
  loading?: boolean
}) {
  return (
    <motion.span
      className={`play-btn ${className ?? ''}`}
      onClick={onClick}
      onKeyDown={(e: React.KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.stopPropagation()
          onClick()
        }
      }}
      whileTap={{ scale: 0.9 }}
      whileHover={{ scale: 1.045 }}
      transition={spring}
      style={{
        width: size,
        height: size,
        cursor: 'pointer',
        ...(color
          ? { background: `linear-gradient(160deg, ${color}, rgba(255,255,255,0.06))`, boxShadow: glow ? `0 10px 32px -8px ${color}` : undefined }
          : {}),
      }}
      role="button"
      tabIndex={0}
      aria-label={label ?? (playing ? 'Pause' : 'Play')}
    >
      <AnimatePresence mode="wait" initial={false}>
        {loading ? (
          <motion.span
            key="loading"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.18 }}
            style={{ display: 'grid', placeItems: 'center', width: size * 0.42, height: size * 0.42 }}
          >
            <span className="mini-spinner" style={{ width: size * 0.38, height: size * 0.38 }} />
          </motion.span>
        ) : (
          <motion.span
            key={playing ? 'pause' : 'play'}
            initial={{ scale: 0.5, opacity: 0, rotate: playing ? -18 : 18 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            exit={{ scale: 0.5, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 24 }}
            style={{ display: 'grid', placeItems: 'center' }}
          >
            {playing ? (
              <IconPause size={size * 0.42} />
            ) : (
              <IconPlay size={size * 0.42} style={{ marginLeft: size * 0.05 }} />
            )}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.span>
  )
}

export function GlassButton({
  children,
  onClick,
  active = false,
  className,
  title,
}: {
  children: ReactNode
  onClick?: () => void
  active?: boolean
  className?: string
  title?: string
}) {
  return (
    <motion.button
      className={`chip ${active ? 'chip-active' : ''} ${className ?? ''}`}
      onClick={onClick}
      whileTap={{ scale: 0.955 }}
      transition={spring}
      data-active={active}
      title={title}
    >
      {children}
    </motion.button>
  )
}

export function GhostButton({
  children,
  onClick,
  className,
  title,
  ariaLabel,
  style,
}: {
  children: ReactNode
  onClick?: () => void
  className?: string
  title?: string
  ariaLabel?: string
  style?: React.CSSProperties
}) {
  return (
    <motion.button
      className={`ghost-btn ${className ?? ''}`}
      onClick={onClick}
      whileTap={{ scale: 0.96 }}
      transition={spring}
      title={title}
      aria-label={ariaLabel}
      style={style}
    >
      {children}
    </motion.button>
  )
}
