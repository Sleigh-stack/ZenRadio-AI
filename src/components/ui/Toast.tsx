import { AnimatePresence, motion } from 'framer-motion'
import { useUI } from '../../store/ui'
import { IconAlert, IconInfo, IconSparkle, IconClose } from './Icons'

/* ============================================================
   ZENRADIO-AI · TOASTS
   Glass notification cards, bottom-right, auto-dismiss.
   ============================================================ */

export type ToastType = import('../../store/ui').Toast

const ICONS = {
  sparkle: IconSparkle,
  info: IconInfo,
  alert: IconAlert,
}

export function Toasts() {
  const toasts = useUI((s) => s.toasts)
  const dismiss = useUI((s) => s.dismissToast)

  return (
    <div className="toast-region">
      <AnimatePresence>
        {toasts.map((t) => {
          const Icon = ICONS[t.icon ?? 'sparkle']
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 24, scale: 0.94, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: 12, scale: 0.96, filter: 'blur(6px)' }}
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              className="toast glass"
            >
              <span className="toast-icon">
                <Icon size={17} />
              </span>
              <div className="grow">
                <div className="t-h3" style={{ fontSize: 13.5 }}>{t.title}</div>
                {t.body && <div className="t-sub">{t.body}</div>}
              </div>
              <button className="icon-btn sm" onClick={() => dismiss(t.id)} aria-label="Dismiss">
                <IconClose size={14} />
              </button>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
