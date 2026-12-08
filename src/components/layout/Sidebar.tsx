import { useUI } from '../../store/ui'
import { usePlayer, itemStation } from '../../store/player'
import { useLibrary } from '../../store/library'
import { getStation } from '../../data/catalog'
import { IconHome, IconRadio, IconCompass, IconLibrary, IconSearch, IconSparkle, IconGlobe, IconSignal } from '../ui/Icons'
import { StationLogo } from '../ui/StationLogo'
import { stationHue } from '../ui/StationCards'
import type { Page } from '../../lib/types'
import type { ReactNode } from 'react'

/* ============================================================
   ZENRADIO-AI · SIDEBAR
   ============================================================ */

function EqDots() {
  const playing = usePlayer((s) => s.playing)
  return (
    <span className={`eq-bars ${playing ? '' : 'paused'}`}>
      <i /><i /><i /><i />
    </span>
  )
}

export function Sidebar() {
  const page = useUI((s) => s.stack[s.stack.length - 1])
  const navigate = useUI((s) => s.navigate)
  const savedStations = useLibrary((s) => s.savedStations)
  const savedRadioStations = useLibrary((s) => s.savedRadioStations)
  const currentStationId = usePlayer((s) => itemStation(s.queue[s.index])?.id ?? null)

  const go = (p: Page) => () => navigate(p)

  const navItem = (
    label: string,
    icon: ReactNode,
    active: boolean,
    onClick: () => void,
    live = false,
  ) => (
    <button className={`nav-item ${active ? 'active' : ''}`} onClick={onClick}>
      {icon}
      <span>{label}</span>
      {live && active && <EqDots />}
    </button>
  )

  return (
    <aside className="sidebar">
      <div className="brand" onClick={go({ name: 'home' })}>
        <div className="brand-mark">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="8" />
            <circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none" />
          </svg>
        </div>
        <div>
          <div className="brand-name">
            ZenRadio<span>·AI</span>
          </div>
          <div className="brand-sub">Liquid Audio</div>
          <div className="brand-sub" style={{ display: 'none' }}>.</div>
        </div>
      </div>

      <div className="nav-section">
        <nav aria-label="Primary">
          {navItem('Home', <IconHome size={19} />, page.name === 'home', go({ name: 'home' }))}
          {navItem('Explore', <IconGlobe size={19} />, ['explore', 'country', 'genre', 'language', 'region', 'radioStation'].includes(page.name), go({ name: 'explore' }))}
          {navItem('Radio', <IconRadio size={19} />, page.name === 'radio' || page.name === 'station', go({ name: 'radio' }), true)}
          {navItem('Discover', <IconCompass size={19} />, page.name === 'discover', go({ name: 'discover' }))}
          {navItem('Search', <IconSearch size={19} />, page.name === 'search', go({ name: 'search' }))}
          {navItem('Library', <IconLibrary size={19} />, page.name === 'library', go({ name: 'library' }))}
        </nav>
      </div>

      <div className="nav-section grow" style={{ overflowY: 'auto' }}>
        <div className="nav-label">Saved Stations</div>
        {savedRadioStations.slice(0, 12).map((st) => (
          <button
            key={st.id}
            className={`nav-item ${currentStationId === st.id ? 'active' : ''}`}
            style={{ ['--nav-hue' as string]: String(stationHue(st.id)) }}
            onClick={() => navigate({ name: 'radioStation', station: st })}
            title={[st.country, st.tags[0]].filter(Boolean).join(' · ') || st.name}
          >
            <StationLogo station={st} size={22} radius={7} />
            <span className="ellipsis">{st.name}</span>
            {currentStationId === st.id && <IconSignal size={13} style={{ marginLeft: 'auto', opacity: 0.7 }} />}
          </button>
        ))}
        {savedStations.map((id) => {
          const st = getStation(id)
          if (!st) return null
          return (
            <button
              key={id}
              className="nav-item"
              onClick={() => navigate({ name: 'station', id })}
              title={st.tagline}
            >
              <span
                className="row-art"
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 7,
                  background: `linear-gradient(135deg, rgba(${st.palette.primary.join(',')},0.9), rgba(${st.palette.deep.join(',')},0.9))`,
                  flexShrink: 0,
                }}
              />
              <span className="ellipsis">{st.name}</span>
            </button>
          )
        })}
        {savedStations.length === 0 && savedRadioStations.length === 0 && (
          <div className="t-sub" style={{ padding: '2px 12px 10px', opacity: 0.7 }}>
            Stations you save appear here — live and from the Engine.
          </div>
        )}
      </div>

      <div className="nav-section" style={{ paddingBottom: 4 }}>
        <button className="nav-item" onClick={() => navigate({ name: 'discover' })}>
          <IconSparkle size={19} />
          <span>Ask the Engine</span>
        </button>
      </div>
    </aside>
  )
}
