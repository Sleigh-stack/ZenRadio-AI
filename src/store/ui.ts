import { create } from 'zustand'
import type { Page } from '../lib/types'

/* ============================================================
   ZENRADIO-AI · UI STATE
   Page navigation stack, overlays, toasts.
   ============================================================ */

export interface Toast {
  id: number
  title: string
  body?: string
  icon?: 'sparkle' | 'info' | 'alert'
}

interface UIState {
  stack: Page[]
  fullPlayerOpen: boolean
  commandOpen: boolean
  toasts: Toast[]
  navigate: (p: Page) => void
  back: () => void
  setFullPlayer: (open: boolean) => void
  toggleCommand: (open?: boolean) => void
  toast: (t: Omit<Toast, 'id'>) => void
  dismissToast: (id: number) => void
}

export const useUI = create<UIState>((set, get) => ({
  stack: [{ name: 'home' }],
  fullPlayerOpen: false,
  commandOpen: false,
  toasts: [],

  navigate: (p) => set((s) => ({ stack: [...s.stack.slice(-24), p], fullPlayerOpen: false })),
  back: () => set((s) => ({ stack: s.stack.length > 1 ? s.stack.slice(0, -1) : s.stack })),
  setFullPlayer: (open) => set({ fullPlayerOpen: open }),
  toggleCommand: (open) => set((s) => ({ commandOpen: open ?? !s.commandOpen })),

  toast: (t) => {
    const id = Date.now() + Math.floor(Math.random() * 1000)
    set((s) => ({ toasts: [...s.toasts.slice(-3), { ...t, id }] }))
    window.setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) }))
    }, 3800)
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
}))

export const pageTop = (): Page => {
  const s = useUI.getState()
  return s.stack[s.stack.length - 1] ?? { name: 'home' }
}
