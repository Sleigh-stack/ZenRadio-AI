import { motion, AnimatePresence } from 'framer-motion'
import { useRecognition } from '../../store/recognition'
import { usePlayer } from '../../store/player'
import { useUI } from '../../store/ui'
import { IconMic, IconSparkle, IconAlert } from '../ui/Icons'
import { CoverArtImage } from '../ui/StationLogo'
import { ShazamLogo, AuddLogo, AcrCloudLogo } from '../ui/ProviderLogos'

/* ============================================================
   ZENRADIO-AI · IDENTIFY
   The Shazam-style recognizer UI: a flutter button that listens
   to the playing stream (or the room mic when the stream is
   unreadable), races the configured services, and surfaces the
   identified song — cover, artist, title — inside the player.
   ============================================================ */

export function IdentifyButton({ size = 'sm' }: { size?: 'sm' | 'lg' }) {
  const phase = useRecognition((s) => s.phase)
  const progress = useRecognition((s) => s.progress)
  const statusText = useRecognition((s) => s.statusText)
  const source = useRecognition((s) => s.source)
  const identify = useRecognition((s) => s.identify)
  const cancel = useRecognition((s) => s.cancel)
  const reset = useRecognition((s) => s.reset)
  const listening = phase === 'listening'
  const busy = phase === 'listening' || phase === 'recognizing'

  const onClick = (): void => {
    if (busy) cancel()
    else {
      reset()
      void identify()
    }
  }

  if (size === 'lg') {
    return (
      <motion.button
        className="identify-btn lg"
        onClick={onClick}
        whileTap={{ scale: 0.94 }}
        aria-label={busy ? 'Cancel identification' : 'Identify this song'}
        style={{ position: 'relative' }}
      >
        {listening && (
          <svg className="identify-ring" viewBox="0 0 56 56">
            <circle className="ring-bg" cx="28" cy="28" r="25" />
            <circle
              className="ring-fill"
              cx="28" cy="28" r="25"
              strokeDasharray={2 * Math.PI * 25}
              strokeDashoffset={2 * Math.PI * 25 * (1 - progress)}
            />
          </svg>
        )}
        <ShazamLogo size={24} style={busy ? { filter: 'drop-shadow(0 0 8px rgba(57,193,214,0.65))' } : undefined} />
      </motion.button>
    )
  }

  return (
    <motion.button
      className="icon-btn sm"
      onClick={onClick}
      whileTap={{ scale: 0.9 }}
      title={busy ? statusText || 'Cancel' : 'Identify song (Shazam-style)'}
      aria-label={busy ? 'Cancel identification' : 'Identify this song'}
      style={{ position: 'relative' }}
    >
      <ShazamLogo size={17} style={busy ? { filter: 'drop-shadow(0 0 6px rgba(57,193,214,0.7))' } : undefined} />
      {busy && <span className="identify-pip" data-source={source ?? 'stream'} />}
    </motion.button>
  )
}

/* ————— Result panel ————— */

type Phase = ReturnType<typeof useRecognition.getState>['phase']

export function IdentifyPanel() {
  const phase: Phase = useRecognition((s) => s.phase)
  const result = useRecognition((s) => s.result)
  const artworkUrl = useRecognition((s) => s.artworkUrl)
  const statusText = useRecognition((s) => s.statusText)
  const source = useRecognition((s) => s.source)
  const reset = useRecognition((s) => s.reset)
  const auto = useRecognition((s) => s.auto)
  const setAuto = useRecognition((s) => s.setAuto)
  const playing = usePlayer((s) => s.playing)
  const toast = useUI((s) => s.toast)
  const active = phase !== 'idle'
  if (!active) return null

  return (
    <AnimatePresence>
      {phase === 'done' && result && <CelebrationBurst key="burst" />}
      <motion.div
        className="identify-panel glass glass-tinted"
        initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        role="status"
      >
        {phase === 'listening' && (
          <div className="identify-state">
            <span className="identify-eq"><i /><i /><i /></span>
            <div>
              <div className="t-h3">Listening{source === 'mic' ? ' via microphone' : ' to the stream'}…</div>
              <div className="t-sub row g8" style={{ alignItems: 'center' }}>
                <ShazamLogo size={13} /><AuddLogo size={13} /><AcrCloudLogo size={13} />
                <span>{statusText || 'Racing Shazam · AudD · ACRCloud'}</span>
              </div>
            </div>
          </div>
        )}

        {phase === 'recognizing' && (
          <div className="identify-state">
            <span className="mini-spinner" />
            <div>
              <div className="t-h3">Matching…</div>
              <div className="t-sub">Comparing the snippet against the recognition service</div>
            </div>
          </div>
        )}

        {phase === 'done' && result && (
          <div className="identify-state">
            {artworkUrl ? (
              <div className="identify-art">
                <CoverArtImage src={artworkUrl} eager className="cover-fill" fallback={<span />} />
              </div>
            ) : (
              <span className="identify-art placeholder"><IconSparkle size={22} /></span>
            )}
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="t-h3 ellipsis">{result.title}</div>
              <div className="t-sub ellipsis">{result.artist}{result.album ? ` · ${result.album}` : ''}{result.year ? ` · ${result.year}` : ''}</div>
              <div className="t-label t-faint row g4" style={{ marginTop: 4, alignItems: 'center' }}>
                IDENTIFIED VIA
                {result.source === 'audd' ? (
                  <span className="provider-badge audd-gl"><AuddLogo size={14} /> AUDD</span>
                ) : result.source === 'acrcloud' ? (
                  <span className="provider-badge acr-gl"><AcrCloudLogo size={14} /> ACRCLOUD</span>
                ) : (
                  <span className="provider-badge shz-gl"><ShazamLogo size={14} /> SHAZAM</span>
                )}
              </div>
            </div>
            <button className="icon-btn sm" onClick={() => { reset(); toast({ title: 'Closed identification', icon: 'info' }) }} aria-label="Dismiss">
              ✕
            </button>
          </div>
        )}

        {phase === 'noMatch' && (
          <div className="identify-state">
            <span className="identify-art placeholder"><IconAlert size={20} /></span>
            <div className="grow">
              <div className="t-h3">Not identified</div>
              <div className="t-sub">{statusText || 'The song may be rare, local, or the snippet too short. Try again mid-song.'}</div>
            </div>
            <button className="icon-btn sm" onClick={() => void useRecognition.getState().identify()} aria-label="Retry">↻</button>
            <button className="icon-btn sm" onClick={reset} aria-label="Dismiss">✕</button>
          </div>
        )}

        {phase === 'micDenied' && (
          <div className="identify-state">
            <span className="identify-art placeholder"><IconMic size={20} /></span>
            <div className="grow">
              <div className="t-h3">Stream and microphone unavailable</div>
              <div className="t-sub">{statusText || 'Allow microphone access, or play a CORS-readable station to identify from its stream.'}</div>
            </div>
            <button className="icon-btn sm" onClick={reset} aria-label="Dismiss">✕</button>
          </div>
        )}

        {phase === 'error' && (
          <div className="identify-state">
            <span className="identify-art placeholder"><IconAlert size={20} /></span>
            <div className="grow">
              <div className="t-h3">Recognition unavailable</div>
              <div className="t-sub">{useRecognition.getState().error ?? statusText}</div>
            </div>
            <button className="icon-btn sm" onClick={reset} aria-label="Dismiss">✕</button>
          </div>
        )}

        {/* Provider status strip + auto-identify toggle */}
        <div className="identify-footer row g10" style={{ alignItems: 'center', marginTop: 10 }}>
          <ProviderStatusStrip />
          <button
            className="identify-auto t-label"
            onClick={() => {
              setAuto(!auto)
              toast({ title: auto ? 'Auto-identify off' : 'Auto-identify on — the Engine listens when metadata is missing', icon: 'sparkle' })
            }}
            data-active={auto}
            aria-pressed={auto}
          >
            AUTO&nbsp;{auto ? 'ON' : 'OFF'} · {playing ? 'LIVE' : 'PAUSED'}
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  )
}

/* ————— Celebration burst on successful identification ————— */

const BURST_PARTICLES = [
  { x: -70, y: -58, c: '#ff8a5c', s: 7 },
  { x: 62, y: -66, c: '#f472b6', s: 6 },
  { x: 84, y: -18, c: '#a78bfa', s: 8 },
  { x: 56, y: 58, c: '#4dd0e1', s: 6 },
  { x: -58, y: 64, c: '#fbbf24', s: 7 },
  { x: -92, y: 8, c: '#f472b6', s: 5 },
  { x: -20, y: -92, c: '#4dd0e1', s: 6 },
  { x: 24, y: 88, c: '#a3e635', s: 5 },
]

function CelebrationBurst() {
  return (
    <motion.div className="identify-burst" aria-hidden initial={{ opacity: 1 }} exit={{ opacity: 0 }}>
      {BURST_PARTICLES.map((p, i) => (
        <motion.span
          key={i}
          className="identify-burst-particle"
          style={{ background: p.c, width: p.s, height: p.s }}
          initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
          animate={{
            x: [0, p.x * 0.6, p.x],
            y: [0, p.y * 0.7 - 14, p.y],
            scale: [0, 1.15, 0.9],
            opacity: [0, 1, 0],
          }}
          transition={{ duration: 1.15, delay: i * 0.04, ease: [0.16, 1, 0.3, 1] }}
        />
      ))}
      <motion.span
        className="identify-burst-ring"
        initial={{ scale: 0.2, opacity: 0.9 }}
        animate={{ scale: 2.1, opacity: 0 }}
        transition={{ duration: 0.9, ease: 'easeOut' }}
      />
    </motion.div>
  )
}

/* ————— Colored provider status strip ————— */

export function ProviderStatusStrip() {
  const configured = useRecognition((s) => s.configuredProviders())
  const items = [
    { id: 'shazam', label: 'Shazam', Logo: ShazamLogo, on: configured.includes('shazam') },
    { id: 'audd', label: 'AudD', Logo: AuddLogo, on: configured.includes('audd') },
    { id: 'acrcloud', label: 'ACRCloud', Logo: AcrCloudLogo, on: configured.includes('acrcloud') },
  ] as const
  return (
    <div className="provider-strip row g8" aria-label="Recognition services">
      {items.map(({ id, label, Logo, on }) => (
        <span key={id} className={`provider-pill ${id} ${on ? 'on' : ''}`} title={on ? `${label} configured` : `${label} — add its key to enable`}>
          <Logo size={14} /> {label}
        </span>
      ))}
    </div>
  )
}

/* ————— Promo badges (Home hero, Radio page) ————— */

export function ProviderBadgeRow({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`provider-badge-row ${compact ? 'compact' : ''}`} aria-label="Powered by music recognition">
      <span className="t-label t-faint">POWERED BY</span>
      <span className="provider-pill shz on"><ShazamLogo size={15} /> Shazam-style</span>
      <span className="provider-pill audd on"><AuddLogo size={15} /> AudD</span>
      <span className="provider-pill acr on"><AcrCloudLogo size={15} /> ACRCloud</span>
    </div>
  )
}
