import { useEffect, useMemo, useState } from 'react'
import { usePlayer } from '../store/player'
import { getTrack } from '../data/catalog'
import { DEFAULT_PALETTE } from '../data/palettes'
import { paletteFromArtwork } from '../services/providers/palette'
import { stationTint } from '../components/ui/StationLogo'
import type { Palette } from '../lib/types'

/* ============================================================
   Ambient palette — the artwork drives the room.
   REAL ARTWORK → colour extraction → environment.
   Falls back to Engine palettes or a station's honest tint.
   ============================================================ */

export function useCurrentPalette(): Palette {
  const item = usePlayer((s) => s.queue[s.index])
  const context = usePlayer((s) => s.context)
  const artworkUrl = usePlayer((s) => s.nowPlayingArtwork?.url ?? null)
  const [artPalette, setArtPalette] = useState<Palette | null>(null)

  useEffect(() => {
    if (!artworkUrl) {
      setArtPalette(null)
      return
    }
    let alive = true
    paletteFromArtwork(artworkUrl)
      .then((p) => {
        if (alive && p) setArtPalette(p)
      })
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [artworkUrl])

  return useMemo(() => {
    if (artPalette) return artPalette
    if (item?.kind === 'engine') {
      const t = getTrack(item.trackId)
      if (t) return t.palette
    }
    if (context?.palette) return context.palette
    if (item?.kind === 'station') return stationTint(item.station.id || item.station.name)
    return DEFAULT_PALETTE
  }, [artPalette, item, context])
}
