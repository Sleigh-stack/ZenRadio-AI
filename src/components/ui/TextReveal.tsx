import { motion } from 'framer-motion'
import { useMemo } from 'react'

/* ============================================================
   ZENRADIO-AI · TEXT REVEALS
   High-end product motion for headings & metadata:
   - WordReveal: per-word blur → sharp stagger
   - LineReveal: masked line slide
   - SwapText: smooth content replacement (crossfade + shift)
   ============================================================ */

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1]

export function WordReveal({
  text,
  className,
  delay = 0,
  stagger = 0.055,
  once = true,
  as: Tag = 'span',
}: {
  text: string
  className?: string
  delay?: number
  stagger?: number
  once?: boolean
  as?: 'span' | 'h1' | 'h2' | 'p' | 'div'
}) {
  const words = useMemo(() => text.split(' '), [text])
  return (
    <Tag className={className} style={{ display: 'block' }}>
      {words.map((w, i) => (
        <span key={i} style={{ display: 'inline-block', overflow: 'hidden', verticalAlign: 'bottom', paddingBottom: '0.12em', marginBottom: '-0.12em' }}>
          <motion.span
            style={{ display: 'inline-block', willChange: 'transform, filter, opacity' }}
            initial={{ opacity: 0, y: '0.55em', filter: 'blur(8px)' }}
            animate={{ opacity: 1, y: '0em', filter: 'blur(0px)' }}
            transition={{ duration: 0.7, delay: delay + i * stagger, ease: EASE_OUT }}
          >
            {w}
            {i < words.length - 1 ? ' ' : ''}
          </motion.span>
        </span>
      ))}
    </Tag>
  )
}

export function LineReveal({
  children,
  className,
  delay = 0,
  as: Tag = 'div',
}: {
  children: React.ReactNode
  className?: string
  delay?: number
  as?: 'div' | 'span' | 'p' | 'h1' | 'h2'
}) {
  return (
    <Tag className={className} style={{ display: 'block', overflow: 'hidden' }}>
      <motion.div
        initial={{ y: '110%' }}
        animate={{ y: '0%' }}
        transition={{ duration: 0.85, delay, ease: EASE_OUT }}
        style={{ willChange: 'transform' }}
      >
        {children}
      </motion.div>
    </Tag>
  )
}

export function SwapText({
  text,
  className,
  duration = 0.45,
}: {
  text: string
  className?: string
  duration?: number
}) {
  return (
    <span className={`swap-text ${className ?? ''}`}>
      <motion.span
        key={text}
        initial={{ opacity: 0, y: 8, filter: 'blur(4px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        exit={{ opacity: 0, y: -8, filter: 'blur(4px)' }}
        transition={{ duration, ease: EASE_OUT }}
        style={{ display: 'inline-block' }}
      >
        {text}
      </motion.span>
    </span>
  )
}
