import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/design.css'
import './styles/app.css'
import './styles/player.css'
import './styles/radio.css'
import './styles/identify.css'
import './styles/vibrancy.css'

/* Dev-only QA hook: lets the artwork/metadata pipeline be driven directly
   during manual verification. Tree-shaken out of production builds. */
if (import.meta.env.DEV) {
  void Promise.all([
    import('./store/player'),
    import('./services/providers/artwork'),
    import('./services/providers/radioBrowser'),
    import('./services/radio/streamPlayer'),
  ]).then(([player, artwork, rb, stream]) => {
    ;(window as unknown as Record<string, unknown>).__zenradio = {
      player, artwork, radioBrowser: rb, streamPlayer: stream.streamPlayer,
    }
  })
}


// Reveal the app once React has mounted
requestAnimationFrame(() => {
  document.getElementById('boot')?.classList.add('done')
  window.setTimeout(() => document.getElementById('boot')?.remove(), 900)
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
