import { useEffect, useState } from 'react'
import { streamPlayer } from '../services/radio/streamPlayer'

/* ============================================================
   Live badge clock — seconds of live listening on the current
   station, sampled once per second (cheap; no rAF needed).
   ============================================================ */

export function useLiveBadge(stationId: string | null, playing: boolean): number {
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    if (!stationId) {
      setElapsed(0)
      return
    }
    const read = () => setElapsed(Math.floor(streamPlayer.liveElapsed))
    read()
    if (!playing) return
    const iv = window.setInterval(read, 1000)
    return () => window.clearInterval(iv)
  }, [stationId, playing])

  return elapsed
}
