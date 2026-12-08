import { motion } from 'framer-motion'
import { WordReveal } from '../components/ui/TextReveal'
import { usePlayer, type PlayContext } from '../store/player'
import { useUI } from '../store/ui'
import { MOODS } from '../data/catalog'
import { composeFromPrompt } from '../services/ai'

/* ============================================================
   ZENRADIO-AI · MOODS
   ============================================================ */

export function MoodsPage() {
  const playTrack = usePlayer((s) => s.playTrack)
  const navigate = useUI((s) => s.navigate)

  const playMood = (moodId: string) => {
    const m = MOODS.find((x) => x.id === moodId)
    if (!m) return
    const res = composeFromPrompt(m.prompts[0])
    const ctx: PlayContext = { type: 'mood', id: m.id, title: `${m.label} session`, palette: res.palette }
    void playTrack(res.trackIds[0], res.trackIds, ctx)
    navigate({ name: 'discover' })
  }

  return (
    <div>
      <div className="page-hero">
        <WordReveal as="h1" text="Moods" className="t-hero" />
        <p className="t-body t-dim t-pretty" style={{ maxWidth: 520 }}>
          Start from how today feels. Each mood composes a live session with the Engine.
        </p>
      </div>

      <motion.div
        style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 14 }}
        variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05 } } }}
        initial="hidden"
        animate="show"
      >
        {MOODS.map((m) => (
          <motion.button
            key={m.id}
            variants={{
              hidden: { opacity: 0, y: 22, filter: 'blur(6px)' },
              show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.55 } },
            }}
            className="mood-card"
            style={{
              height: 150,
              ['--sc1' as string]: m.palette.primary.join(','),
              ['--sc2' as string]: m.palette.secondary.join(','),
              ['--sc3' as string]: m.palette.deep.join(','),
            }}
            onClick={() => playMood(m.id)}
          >
            <span className="mood-bg" />
            <span className="mood-content" style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <span className="t-h2" style={{ color: '#fff' }}>{m.label}</span>
              <span className="mood-hint">{m.hint}</span>
              <span className="t-sub" style={{ color: 'rgba(255,255,255,0.55)', fontStyle: 'italic' }}>
                “{m.prompts[0]}”
              </span>
            </span>
          </motion.button>
        ))}
      </motion.div>
      <div style={{ height: 40 }} />
    </div>
  )
}
