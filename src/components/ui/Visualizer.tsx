import { useEffect, useRef } from 'react'
import { engine } from '../../audio/engine'

/* ============================================================
   ZENRADIO-AI · VISUALIZER
   A silky spectrum ribbon drawn on canvas, fed by the engine's
   analyser. GPU-light: one small canvas, rAF, 2d context.
   ============================================================ */

export function Visualizer({
  height = 46,
  color,
  className,
  bars = 56,
}: {
  height?: number
  color?: string
  className?: string
  bars?: number
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const colorRef = useRef(color)
  colorRef.current = color

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let raf = 0
    let w = 0
    let h = 0
    const dpr = Math.min(2, window.devicePixelRatio || 1)

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      w = canvas.width = Math.max(1, Math.floor(rect.width * dpr))
      h = canvas.height = Math.max(1, Math.floor(rect.height * dpr))
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    const smooth = new Float32Array(bars)
    const draw = () => {
      raf = requestAnimationFrame(draw)
      const spectrum = engine.getSpectrum(bars)
      ctx.clearRect(0, 0, w, h)
      if (!spectrum) return

      const col = colorRef.current ?? 'rgba(248,230,192,0.85)'
      const barW = w / bars
      for (let i = 0; i < bars; i++) {
        const target = Math.pow(spectrum[i], 1.35)
        smooth[i] += (target - smooth[i]) * 0.25
        const v = Math.max(0.015, smooth[i])
        const bh = v * h * 0.92
        const x = i * barW
        ctx.fillStyle = col
        // rounded bar
        const r = Math.min(barW * 0.3, 2.5 * dpr)
        const bw = Math.max(1.5 * dpr, barW * 0.5)
        const bx = x + (barW - bw) / 2
        ctx.beginPath()
        ctx.roundRect?.(bx, h - bh, bw, bh, r)
        if (!ctx.roundRect) ctx.rect(bx, h - bh, bw, bh)
        ctx.fill()
      }
    }
    raf = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [bars])

  return <canvas ref={canvasRef} className={className} style={{ width: '100%', height, display: 'block' }} />
}
