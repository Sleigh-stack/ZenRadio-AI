import { useRef, useCallback, useEffect, useState } from 'react'

/* ============================================================
   ZENRADIO-AI · SLIDER
   A physical glass slider used for scrubbing & volume.
   Pointer-capture based, keyboard accessible, hover expansion,
   drag state exposed for the artwork tilt effect.
   ============================================================ */

interface SliderProps {
  value: number // 0..1
  onChange: (v: number) => void
  onCommit?: (v: number) => void
  color?: string
  height?: number
  className?: string
  ariaLabel: string
}

export function Slider({ value, onChange, onCommit, color, height = 5, className, ariaLabel }: SliderProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)
  const [hover, setHover] = useState(false)
  const [local, setLocal] = useState(value)
  const valueRef = useRef(value)
  valueRef.current = value

  useEffect(() => {
    if (!dragging) setLocal(value)
  }, [value, dragging])

  const posFromEvent = useCallback((clientX: number): number => {
    const el = ref.current
    if (!el) return 0
    const rect = el.getBoundingClientRect()
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
  }, [])

  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault()
    ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
    setDragging(true)
    const v = posFromEvent(e.clientX)
    setLocal(v)
    onChange(v)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging) return
    const v = posFromEvent(e.clientX)
    setLocal(v)
    onChange(v)
  }

  const onPointerUp = (e: React.PointerEvent) => {
    if (!dragging) return
    ;(e.target as HTMLElement).releasePointerCapture?.(e.pointerId)
    setDragging(false)
    const v = posFromEvent(e.clientX)
    onChange(v)
    onCommit?.(v)
  }

  const pct = Math.round((dragging ? local : value) * 1000) / 10

  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={`slider ${dragging ? 'dragging' : ''} ${className ?? ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          const v = Math.min(1, valueRef.current + 0.05)
          onChange(v); onCommit?.(v)
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
          const v = Math.max(0, valueRef.current - 0.05)
          onChange(v); onCommit?.(v)
        }
        e.stopPropagation()
      }}
      style={{ '--slider-h': `${height}px`, ...(color ? { '--slider-color': color } : {}) } as React.CSSProperties}
    >
      <div className="slider-track">
        <div
          className="slider-fill"
          style={{ width: `${pct}%`, boxShadow: color ? `0 0 10px ${color}` : undefined }}
        />
        {(hover || dragging) && (
          <div className="slider-thumb" style={{ left: `${pct}%`, background: color ?? 'var(--gold)' }} />
        )}
        {(hover || dragging) && <div className="slider-hover-track" />}
      </div>
    </div>
  )
}
