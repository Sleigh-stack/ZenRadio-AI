import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useUI } from '../../store/ui'
import { usePlayer, type PlayContext } from '../../store/player'
import { STATIONS, ALL_TRACKS } from '../../data/catalog'
import { composeFromPrompt, stationSequence } from '../../services/ai'
import { IconSearch, IconSparkle, IconRadio, IconPlay } from '../ui/Icons'
import type { Page } from '../../lib/types'

/* ============================================================
   ZENRADIO-AI · COMMAND PALETTE (⌘K)
   Quick nav, AI prompts, station jumps.
   ============================================================ */

interface Cmd {
  id: string
  label: string
  hint?: string
  icon: React.ReactNode
  run: () => void
}

export function CommandPalette() {
  const toggleCommand = useUI((s) => s.toggleCommand)
  const navigate = useUI((s) => s.navigate)
  const playTrack = usePlayer((s) => s.playTrack)
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const commands = useMemo<Cmd[]>(() => {
    const base: Cmd[] = [
      {
        id: 'nav-home',
        label: 'Go to Home',
        icon: <IconRadio size={16} />,
        run: () => navigate({ name: 'home' } as Page),
      },
      { id: 'nav-radio', label: 'Go to Radio', icon: <IconRadio size={16} />, run: () => navigate({ name: 'radio' }) },
      { id: 'nav-discover', label: 'Ask the Engine', icon: <IconSparkle size={16} />, run: () => navigate({ name: 'discover' }) },
      { id: 'nav-search', label: 'Search', icon: <IconSearch size={16} />, run: () => navigate({ name: 'search' }) },
      { id: 'nav-library', label: 'Library', icon: <IconRadio size={16} />, run: () => navigate({ name: 'library' }) },
    ]

    const stationCmds: Cmd[] = STATIONS.slice(0, 6).map((st) => ({
      id: `station-${st.id}`,
      label: `Play ${st.name}`,
      hint: st.tagline,
      icon: <IconRadio size={16} />,
      run: () => {
        const seq = stationSequence(st.matchTags, Date.now() % 100000)
        void playTrack(seq[0], seq, { type: 'station', id: st.id, title: st.name, palette: st.palette })
        navigate({ name: 'station', id: st.id })
      },
    }))

    const aiCmds: Cmd[] = [
      'something atmospheric for studying',
      'energetic electronic music',
      'a late-night drive',
    ].map((p) => ({
      id: `ai-${p}`,
      label: `Ask: “${p}”`,
      hint: 'ZenRadio Intelligence',
      icon: <IconSparkle size={16} />,
      run: () => {
        const res = composeFromPrompt(p)
        const ctx: PlayContext = { type: 'ai', id: p, title: res.title, palette: res.palette }
        void playTrack(res.trackIds[0], res.trackIds, ctx)
        navigate({ name: 'discover' })
      },
    }))

    const trackCmds: Cmd[] = ALL_TRACKS
      .filter((t) => q.length > 1 && t.title.toLowerCase().includes(q.toLowerCase()))
      .slice(0, 4)
      .map((t) => ({
        id: `track-${t.id}`,
        label: t.title,
        hint: 'Track',
        icon: <IconPlay size={14} />,
        run: () => {
          void playTrack(t.id, [t.id], { type: 'search', id: 'single', title: 'Single track' })
        },
      }))

    const list = [...base, ...stationCmds, ...aiCmds]
    return q.trim()
      ? list.filter((c) => c.label.toLowerCase().includes(q.toLowerCase())).concat(trackCmds)
      : [...list, ...trackCmds]
  }, [q, navigate, playTrack])

  useEffect(() => setSel(0), [q])

  const runSelected = () => {
    commands[sel]?.run()
    toggleCommand(false)
  }

  return (
    <motion.div
      className="command-veil"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      onClick={() => toggleCommand(false)}
    >
      <motion.div
        className="command-card"
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: -14, scale: 0.97, filter: 'blur(6px)' }}
        animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
        exit={{ opacity: 0, y: -10, scale: 0.98, filter: 'blur(6px)' }}
        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
      >
        <input
          ref={inputRef}
          className="command-input"
          placeholder="Type a command, a station, or what you feel like hearing…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(commands.length - 1, s + 1)) }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)) }
            else if (e.key === 'Enter') runSelected()
          }}
        />
        <div className="command-list">
          {commands.length === 0 ? (
            <div className="command-empty">
              <IconSearch size={22} />
              <div className="t-sub">No matches. Try describing a mood instead.</div>
            </div>
          ) : (
            commands.map((c, i) => (
              <button
                key={c.id}
                className={`command-item ${i === sel ? 'selected' : ''}`}
                onClick={() => { c.run(); toggleCommand(false) }}
                onMouseEnter={() => setSel(i)}
              >
                <span className="ci-icon">{c.icon}</span>
                <span className="grow" style={{ textAlign: 'left' }}>
                  <span className="t-h3" style={{ fontSize: 13.5 }}>{c.label}</span>
                  {c.hint && <span className="t-sub" style={{ display: 'block' }}>{c.hint}</span>}
                </span>
                {i === sel && <span className="kbd">↵</span>}
              </button>
            ))
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}
