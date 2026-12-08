import { motion } from 'framer-motion'
import type { ComponentProps } from 'react'

/* ============================================================
   ZENRADIO-AI · CLICKABLE
   A div with button semantics — for cards that contain real
   <button>/<span role=button> elements (nested buttons are
   invalid HTML and break React's DOM rules).
   ============================================================ */

type MotionDivProps = ComponentProps<typeof motion.div>

export function Clickable({ onKeyDown, ...props }: MotionDivProps) {
  return (
    <motion.div
      {...props}
      role={props.role ?? 'button'}
      tabIndex={props.tabIndex ?? 0}
      onKeyDown={(e) => {
        onKeyDown?.(e)
        if (e.key === 'Enter' || e.key === ' ') {
          ;(e.currentTarget as HTMLElement).click()
        }
      }}
    />
  )
}
