import { useUI } from '../../store/ui'
import { IconHome, IconRadio, IconCompass, IconLibrary, IconGlobe } from '../ui/Icons'
import type { Page } from '../../lib/types'
import type { ReactNode } from 'react'

/* ============================================================
   ZENRADIO-AI · MOBILE NAV
   ============================================================ */

export function MobileNav() {
  const page = useUI((s) => s.stack[s.stack.length - 1])
  const navigate = useUI((s) => s.navigate)

  const item = (label: string, icon: ReactNode, active: boolean, to: Page) => (
    <button className={`mobile-nav-item ${active ? 'active' : ''}`} onClick={() => navigate(to)}>
      {icon}
      <span>{label}</span>
    </button>
  )

  return (
    <nav className="mobile-nav" aria-label="Mobile">
      {item('Home', <IconHome size={20} />, page.name === 'home', { name: 'home' })}
      {item('Explore', <IconGlobe size={20} />, ['explore', 'country', 'genre', 'language', 'region', 'radioStation'].includes(page.name), { name: 'explore' })}
      {item('Radio', <IconRadio size={20} />, page.name === 'radio' || page.name === 'station', { name: 'radio' })}
      {item('AI', <IconCompass size={20} />, page.name === 'discover', { name: 'discover' })}
      {item('Library', <IconLibrary size={20} />, page.name === 'library', { name: 'library' })}
    </nav>
  )
}
