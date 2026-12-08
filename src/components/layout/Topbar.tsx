import { useEffect, useState } from 'react'
import { useUI } from '../../store/ui'
import { IconChevronLeft, IconChevronRight, IconSearch, IconSparkle } from '../ui/Icons'

/* ============================================================
   ZENRADIO-AI · TOPBAR
   ============================================================ */

export function Topbar() {
  const navigate = useUI((s) => s.navigate)
  const back = useUI((s) => s.back)
  const stack = useUI((s) => s.stack)
  const [now, setNow] = useState(new Date())

  useEffect(() => {
    const iv = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(iv)
  }, [])

  const hour = now.getHours()
  const phase =
    hour < 5 ? 'Late night listening' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : hour < 22 ? 'Good evening' : 'Good night'
  const time = now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })

  return (
    <header className="topbar">
      <div className="back-fwd hidden-mobile">
        <button
          className="icon-btn"
          onClick={back}
          disabled={stack.length < 2}
          style={{ opacity: stack.length < 2 ? 0.4 : 1 }}
          aria-label="Back"
        >
          <IconChevronLeft size={18} />
        </button>
        <button
          className="icon-btn"
          onClick={() => navigate(stack[stack.length - 2] ?? { name: 'home' })}
          disabled={stack.length < 2}
          style={{ opacity: stack.length < 2 ? 0.4 : 1 }}
          aria-label="Forward"
        >
          <IconChevronRight size={18} />
        </button>
      </div>

      <button className="topbar-search" onClick={() => navigate({ name: 'search' })} aria-label="Search ZenRadio">
        <IconSearch size={17} />
        <span className="t-sub">Search tracks, moods, stations…</span>
        <span className="kbd">/</span>
      </button>

      <div className="topbar-right">
        <button className="chip" onClick={() => navigate({ name: 'discover' })}>
          <IconSparkle size={14} />
          <span className="hidden-mobile">Ask the Engine</span>
        </button>
        <div className="topbar-clock hidden-mobile">
          <div className="t-h3" style={{ fontSize: 13 }}>{time}</div>
          <div className="t-label" style={{ letterSpacing: '0.12em' }}>{phase}</div>
        </div>
      </div>
    </header>
  )
}
