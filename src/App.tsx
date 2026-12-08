import { useEffect } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Ambient } from './components/layout/Ambient'
import { Sidebar } from './components/layout/Sidebar'
import { MobileNav } from './components/layout/MobileNav'
import { Topbar } from './components/layout/Topbar'
import { MiniPlayer } from './components/player/MiniPlayer'
import { FullPlayer } from './components/player/FullPlayer'
import { CommandPalette } from './components/layout/CommandPalette'
import { Toasts } from './components/ui/Toast'
import { PageRouter } from './pages/PageRouter'
import type { Page } from './lib/types'
import { useUI } from './store/ui'
import { usePlayer, bindEngineToStore } from './store/player'
import { stationStarted, trackStarted } from './store/library'
import { engine } from './audio/engine'

/* ============================================================
   ZENRADIO-AI · APP SHELL
   ============================================================ */

export default function App() {
  const stack = useUI((s) => s.stack)
  const page = stack[stack.length - 1]
  const fullPlayerOpen = useUI((s) => s.fullPlayerOpen)
  const commandOpen = useUI((s) => s.commandOpen)

  // Engine → store binding + play-history recording (once)
  useEffect(() => {
    const unbind = bindEngineToStore()

    let lastId = ''
    const iv = window.setInterval(() => {
      const t = engine.currentTrack
      if (t && engine.isPlaying && t.id !== lastId) {
        lastId = t.id
        const context = usePlayer.getState().context
        if (context) trackStarted(t.id, context.title)
      }
    }, 700)

    // Live-station history: recorded once each time a broadcast actually starts
    let lastStationId = ''
    const unsubStation = usePlayer.subscribe((s) => {
      const item = s.queue[s.index]
      if (!item || item.kind !== 'station') {
        lastStationId = ''
        return
      }
      if (!s.playing || s.loading || item.station.id === lastStationId) return
      lastStationId = item.station.id
      stationStarted(item.station, s.context?.title ?? 'Live radio')
    })

    const onVis = () => void engine.resumeIfSuspended()
    document.addEventListener('visibilitychange', onVis)

    return () => {
      unbind()
      unsubStation()
      window.clearInterval(iv)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  // Hash deep-linking: #radio, #explore, #library… route on load + change.
  // The SPA never wrote location.hash before, but users naturally try it.
  useEffect(() => {
    const route: Record<string, Page> = {
      '#home': { name: 'home' },
      '#explore': { name: 'explore' },
      '#radio': { name: 'radio' },
      '#discover': { name: 'discover' },
      '#search': { name: 'search' },
      '#library': { name: 'library' },
      '#moods': { name: 'moods' },
    }
    const apply = () => {
      const target = route[window.location.hash.toLowerCase()]
      if (target) {
        const current = useUI.getState().stack.slice(-1)[0]
        if (current?.name !== target.name) useUI.getState().navigate(target)
      }
    }
    apply()
    window.addEventListener('hashchange', apply)
    return () => window.removeEventListener('hashchange', apply)
  }, [])

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const ui = useUI.getState()
      const tag = (e.target as HTMLElement)?.tagName
      const typing = tag === 'INPUT' || tag === 'TEXTAREA'
      if (e.key === '/' && !typing) {
        e.preventDefault()
        ui.navigate({ name: 'search' })
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        ui.toggleCommand()
      } else if (e.key === 'Escape') {
        if (ui.commandOpen) ui.toggleCommand(false)
        else if (ui.fullPlayerOpen) ui.setFullPlayer(false)
      } else if (!typing && e.key === ' ') {
        e.preventDefault()
        void usePlayer.getState().toggle()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <>
      <Ambient />
      <div className="shell">
        <Sidebar />
        <div className="main-area">
          <Topbar />
          <PageRouter page={page} />
        </div>
        <MiniPlayer />
        <MobileNav />
      </div>
      <AnimatePresence>{fullPlayerOpen && <FullPlayer />}</AnimatePresence>
      <AnimatePresence>{commandOpen && <CommandPalette />}</AnimatePresence>
      <Toasts />
    </>
  )
}
