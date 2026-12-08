import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { WordReveal, SwapText } from '../components/ui/TextReveal'
import { Artwork } from '../components/ui/Artwork'
import { StationCard, StationGridSkeleton } from '../components/ui/StationCards'
import { PlayButton, GhostButton } from '../components/ui/Buttons'
import { IconSparkle, IconSend, IconDice, IconHeart, IconGlobe, IconAlert, IconRefresh, IconTag } from '../components/ui/Icons'
import { usePlayer, type PlayContext } from '../store/player'
import { useLibrary } from '../store/library'
import { useUI } from '../store/ui'
import { composeFromPrompt } from '../services/ai'
import { getTrack, getArtist } from '../data/catalog'
import { parseRadioIntent, intentToQuery, describeIntent, type RadioIntent } from '../services/radio/intent'
import { useStations } from '../hooks/useStations'
import type { AIMoodResult } from '../lib/types'
import { fmtTime } from '../hooks/usePlayerClock'

/* ============================================================
   ZENRADIO-AI · DISCOVER
   Ask for anything: “Japanese rock from Tokyo”, “Hindi news”,
   “late-night techno”, “something energetic for coding”.
   The Engine reads the request against REAL directory metadata
   and answers with real, playable stations. A separate mode
   composes generative Engine sessions when you want them.
   ============================================================ */

const WORLD_EXAMPLES = [
  'Japanese city-pop from Tokyo',
  'Late-night techno from Berlin',
  'Hindi news right now',
  'French classical radio',
  'Football talk from the UK',
  '80s rock from the USA',
  'Arabic quran recitation',
  'Something energetic for coding',
]

/** Mood-ish words mapped to real directory tags (never to fake results). */
const MOOD_TAGS: Record<string, string[]> = {
  energetic: ['dance', 'edm', 'techno'],
  energy: ['dance', 'edm'],
  workout: ['dance', 'edm', 'hits'],
  gym: ['dance', 'edm'],
  coding: ['electronic', 'ambient'],
  focus: ['ambient', 'classical'],
  study: ['classical', 'ambient'],
  work: ['jazz', 'classical'],
  relax: ['chillout', 'ambient'],
  calm: ['ambient', 'chillout'],
  sleep: ['ambient', 'new age'],
  night: ['chillout', 'lounge'],
  party: ['dance', 'house', 'hits'],
  morning: ['easy listening', 'pop'],
  sad: ['blues', 'soul'],
  happy: ['pop', 'hits'],
  romantic: ['love songs', 'easy listening'],
  driving: ['rock', 'pop'],
  retro: ['oldies', '80s'],
  jazz: ['jazz'],
}

const THINKING_LINES = [
  'Reading the shape of your request…',
  'Mapping it onto real station metadata…',
  'Scanning the global directory…',
  'Weighing votes, freshness and relevance…',
  'Tuning the final list…',
]

type Phase = 'idle' | 'thinking' | 'done'
type Mode = 'world' | 'engine'

interface WorldResult {
  intent: RadioIntent
  description: string
}

export function DiscoverPage() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [mode, setMode] = useState<Mode>('world')
  const [prompt, setPrompt] = useState('')
  const [result, setResult] = useState<AIMoodResult | null>(null)
  const [world, setWorld] = useState<WorldResult | null>(null)
  const [thinkLine, setThinkLine] = useState(0)
  const playTrack = usePlayer((s) => s.playTrack)
  const playStations = usePlayer((s) => s.playStations)
  const navigate = useUI((s) => s.navigate)
  const toast = useUI((s) => s.toast)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (phase !== 'thinking') return
    setThinkLine(0)
    const iv = window.setInterval(() => setThinkLine((l) => Math.min(THINKING_LINES.length - 1, l + 1)), 560)
    return () => window.clearInterval(iv)
  }, [phase])

  /* ————— parse + query ————— */
  const run = (text: string) => {
    const q = text.trim()
    if (!q) return
    setPrompt(q)
    setPhase('thinking')
    setResult(null)
    setWorld(null)

    const intent = parseRadioIntent(q)
    // Mood fallback: map feeling words onto real tags so the search still lands on real stations
    if (!intent.structured) {
      const words = q.toLowerCase().split(/[^a-z]+/).filter(Boolean)
      const moodTag = words.map((w) => MOOD_TAGS[w]).find(Boolean)
      if (moodTag) {
        intent.tags = [moodTag[0]]
        intent.secondaryTag = moodTag[1]
        intent.chips.push(q.split(/\s+/)[0].replace(/\b[a-z]/, (c) => c.toUpperCase()))
        intent.structured = true
      }
    }

    const finish = () => {
      if (mode === 'engine' || !intent.structured) {
        setResult(composeFromPrompt(q))
        setMode(mode === 'engine' ? 'engine' : 'engine')
        setPhase('done')
        return
      }
      setWorld({ intent, description: describeIntent(intent, q) })
      setPhase('done')
    }
    window.setTimeout(finish, 1500)
  }

  /* ————— world result data ————— */
  const worldQuery = useMemo(() => (world ? intentToQuery(world.intent, 24) : null), [world])
  const worldStations = useStations(worldQuery, 24)

  const playWorld = (index = 0) => {
    const list = worldStations.stations
    if (list.length === 0) return
    const s = list[Math.min(index, list.length - 1)]
    void playStations([s, ...list.filter((x) => x.id !== s.id)], 0, {
      type: 'ai',
      id: prompt,
      title: prompt,
    })
  }

  const playSession = (res: AIMoodResult, startIndex = 0) => {
    if (res.trackIds.length === 0) return
    const ctx: PlayContext = { type: 'ai', id: res.title, title: res.title, palette: res.palette }
    void playTrack(res.trackIds[startIndex], res.trackIds, ctx)
  }

  const saveSession = (res: AIMoodResult) => {
    const lib = useLibrary.getState()
    const first = getTrack(res.trackIds[0])
    if (first) lib.toggleLike(first.id)
    toast({ title: 'Session saved to your Library', body: `“${res.title}” — start with the first track liked.` })
  }

  return (
    <div>
      {/* ————— Prompt hero ————— */}
      <div className="discover-hero">
        <div className="dh-glow" />
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} className="row g8" style={{ position: 'relative' }}>
          <IconSparkle size={15} style={{ color: 'var(--gold)' }} />
          <span className="t-micro" style={{ color: 'var(--gold)' }}>ZenRadio Intelligence</span>
        </motion.div>
        <h2 style={{ position: 'relative' }}>
          <WordReveal text="What should the world sound like?" delay={0.1} />
        </h2>
        <p className="t-sub t-pretty" style={{ position: 'relative', maxWidth: 560 }}>
          Ask for a country, a city, a language, a genre or a feeling — the Engine answers with real live stations.
        </p>
        <div className="discover-input-row" style={{ position: 'relative' }}>
          <input
            ref={inputRef}
            className="discover-input"
            placeholder="“Japanese rock from Tokyo”, “Hindi news”…"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && run(prompt)}
            aria-label="Describe what you want to hear"
          />
          <motion.button className="discover-send" onClick={() => run(prompt)} whileTap={{ scale: 0.9 }} aria-label="Search the world">
            <IconSend size={20} />
          </motion.button>
        </div>
        <div className="discover-chips" style={{ position: 'relative' }}>
          {WORLD_EXAMPLES.map((ex) => (
            <button key={ex} className="chip" onClick={() => { setMode('world'); run(ex) }}>
              {ex}
            </button>
          ))}
        </div>
        <div className="row g8" style={{ position: 'relative', marginTop: 14 }}>
          <button className="chip" data-active={mode === 'world'} onClick={() => setMode('world')}>
            <IconGlobe size={13} /> Real stations
          </button>
          <button className="chip" data-active={mode === 'engine'} onClick={() => setMode('engine')}>
            <IconSparkle size={13} /> Engine session
          </button>
        </div>
      </div>

      {/* ————— Thinking ————— */}
      <AnimatePresence mode="wait">
        {phase === 'thinking' && (
          <motion.div
            key="thinking"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14, filter: 'blur(6px)' }}
            transition={{ duration: 0.45 }}
            className="glass glass-tinted ai-thinking"
          >
            <div className="orbit"><i /></div>
            <div className="thinking-lines">
              <SwapText text={THINKING_LINES[thinkLine]} className="thinking-line" />
              <span className="t-label">Reading “{prompt}”</span>
            </div>
          </motion.div>
        )}

        {/* ————— World results ————— */}
        {phase === 'done' && world && (
          <motion.section
            key="world"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="glass glass-tinted ai-session"
          >
            <div className="session-head">
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="session-badge"><i /> Live stations · grounded in real metadata</div>
                <WordReveal as="h1" text="Here's what's on air" className="t-h1" />
                <p className="t-body t-dim t-pretty" style={{ maxWidth: 640, marginTop: 8 }}>{world.description}</p>
                <div className="row g6 wrap" style={{ marginTop: 10 }}>
                  {world.intent.countryCode && (
                    <button className="tag-pill gold" onClick={() => navigate({ name: 'country', code: world.intent.countryCode!, countryName: world.intent.countryCode! })}>
                      {world.intent.countryCode}
                    </button>
                  )}
                  {world.intent.language && (
                    <button className="tag-pill gold" onClick={() => navigate({ name: 'language', lang: world.intent.language! })}>
                      {world.intent.language}
                    </button>
                  )}
                  {world.intent.tags.map((t) => (
                    <button key={t} className="tag-pill gold" onClick={() => navigate({ name: 'genre', tag: t })}>
                      <IconTag size={10} /> {t}
                    </button>
                  ))}
                </div>
              </div>
              <div className="row g10">
                <PlayButton playing={false} size={50} onClick={() => playWorld(0)} label="Play the best match" />
                <GhostButton className="primary" onClick={() => playWorld(0)}>
                  Play the dial
                </GhostButton>
                <GhostButton onClick={() => run(prompt)} title="Regenerate">
                  <IconDice size={15} /> Again
                </GhostButton>
              </div>
            </div>

            {worldStations.loading ? (
              <StationGridSkeleton count={8} />
            ) : worldStations.error ? (
              <div className="state-panel glass">
                <IconAlert size={17} />
                <span>{worldStations.error}</span>
                <GhostButton onClick={worldStations.reload}><IconRefresh size={14} /> Retry</GhostButton>
              </div>
            ) : worldStations.stations.length === 0 ? (
              <div className="empty-state" style={{ padding: '28px 0' }}>
                <div className="es-icon"><IconGlobe size={20} /></div>
                <div className="t-h3">Nothing live matched that reading</div>
                <div className="t-sub t-pretty" style={{ maxWidth: 420 }}>
                  The directory has no live station for this exact mix right now. Try a broader genre or a neighbouring country.
                </div>
              </div>
            ) : (
              <>
                <div className="radio-grid">
                  {worldStations.stations.map((s, i) => (
                    <StationCard key={s.id} station={s} onPlay={(x) => void playStations([x, ...worldStations.stations.filter((y) => y.id !== x.id)], 0, { type: 'ai', id: prompt, title: prompt })} delay={Math.min(i * 0.03, 0.35)} />
                  ))}
                </div>
                {worldStations.hasMore && (
                  <div className="row center" style={{ marginTop: 14 }}>
                    <GhostButton onClick={worldStations.loadMore}>{worldStations.loadingMore ? 'Tuning more…' : 'Load more'}</GhostButton>
                  </div>
                )}
              </>
            )}
          </motion.section>
        )}

        {/* ————— Engine session results ————— */}
        {phase === 'done' && result && (
          <motion.section
            key="result"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="glass glass-tinted ai-session"
          >
            <div className="session-head">
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="session-badge"><i /> Engine session · composed live · {result.trackIds.length} tracks</div>
                <WordReveal as="h1" text={result.title} className="t-h1" />
                <p className="t-body t-dim t-pretty" style={{ maxWidth: 620, marginTop: 8 }}>{result.narrative}</p>
              </div>
              <div className="row g10">
                <PlayButton playing={false} size={50} onClick={() => playSession(result)} label="Play session" />
                <GhostButton className="primary" onClick={() => playSession(result)}>Play session</GhostButton>
                <GhostButton onClick={() => run(prompt)} title="Regenerate">
                  <IconDice size={15} /> Again
                </GhostButton>
                <GhostButton onClick={() => saveSession(result)}>
                  <IconHeart size={15} /> Save
                </GhostButton>
              </div>
            </div>

            <div className="session-params">
              <ParamBar label="Energy" value={result.params.energy} />
              <ParamBar label="Brightness" value={result.params.brightness} />
              <ParamBar label="Density" value={result.params.density} />
              <ParamBar label="Organic ↔ Electronic" value={result.params.organic} />
              <div className="session-param">
                <span className="t-label">Tempo</span>
                <span className="t-h3" style={{ fontSize: 13 }}>≈ {result.params.tempo} BPM</span>
              </div>
            </div>

            <div className="session-track-row">
              {result.trackIds.map((tid, i) => {
                const t = getTrack(tid)
                if (!t) return null
                return (
                  <motion.button
                    key={tid}
                    className="track-card glass-int"
                    style={{ padding: 10 }}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.08 + i * 0.045, duration: 0.5 }}
                    onClick={() => playSession(result, i)}
                  >
                    <div style={{ position: 'relative' }}>
                      <Artwork palette={t.palette} seed={t.albumId} radius={12} />
                      <span className="hover-play">
                        <PlayButton playing={false} size={34} onClick={() => playSession(result, i)} />
                      </span>
                    </div>
                    <span className="track-meta">
                      <span className="t-h3">{t.title}</span>
                      <span className="t-sub ellipsis">{getArtist(t.artistId)?.name} · {fmtTime(t.durationSec)}</span>
                    </span>
                  </motion.button>
                )
              })}
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* ————— Idle: real curations ————— */}
      {phase === 'idle' && <IdleCurations />}
      <div style={{ height: 40 }} />
    </div>
  )
}

/** Idle state: real directory curations instead of a static list. */
function IdleCurations() {
  const trending = useStations({ order: 'clicks', limit: 8 }, 8)

  return (
    <>
      <div className="section-head">
        <div>
          <h2 className="t-h2">What the world is playing</h2>
          <div className="t-sub" style={{ marginTop: 2 }}>Live signals, straight from the directory</div>
        </div>
      </div>
      {trending.loading ? (
        <StationGridSkeleton count={8} />
      ) : (
        <div className="radio-grid compact">
          {trending.stations.slice(0, 8).map((s, i) => (
            <StationCard key={s.id} station={s} onPlay={(x) => void usePlayer.getState().playStations([x, ...trending.stations.filter((y) => y.id !== x.id)], 0, { type: 'radio', id: x.id, title: x.name })} delay={Math.min(i * 0.03, 0.25)} />
          ))}
        </div>
      )}
    </>
  )
}

function ParamBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="session-param">
      <span className="t-label">{label}</span>
      <span className="sp-bar">
        <motion.i initial={{ width: 0 }} animate={{ width: `${Math.round(value * 100)}%` }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 0.2 }} />
      </span>
      <span className="t-num" style={{ color: 'var(--ink-low)' }}>{Math.round(value * 100)}</span>
    </div>
  )
}
