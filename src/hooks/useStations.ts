import { useCallback, useEffect, useRef, useState } from 'react'
import { radioBrowser } from '../services/providers/radioBrowser'
import type { RadioStation, StationQuery } from '../services/providers/types'

/* ============================================================
   Global station data hooks — loading / error / pagination are
   first-class so every surface can render polished states.
   ============================================================ */

export interface StationsResult {
  stations: RadioStation[]
  loading: boolean
  loadingMore: boolean
  error: string | null
  hasMore: boolean
  loadMore: () => void
  reload: () => void
}

export function useStations(query: StationQuery | null, pageSize = 30): StationsResult {
  const [stations, setStations] = useState<RadioStation[]>([])
  const [loading, setLoading] = useState(!!query)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const genRef = useRef(0)
  const key = query ? JSON.stringify(query) : ''

  const run = useCallback(
    async (offset: number, mode: 'replace' | 'append') => {
      if (!query) return
      const gen = ++genRef.current
      if (mode === 'replace') {
        setLoading(true)
        setHasMore(false)
      } else {
        setLoadingMore(true)
      }
      setError(null)
      try {
        const page = await radioBrowser.search({ ...query, limit: pageSize, offset })
        if (gen !== genRef.current) return
        setStations((prev) => (mode === 'replace' ? page.stations : dedupe([...prev, ...page.stations])))
        setHasMore(page.hasMore)
      } catch {
        if (gen !== genRef.current) return
        setError('The radio directory is not answering right now.')
        if (mode === 'replace') setStations([])
      } finally {
        if (gen === genRef.current) {
          setLoading(false)
          setLoadingMore(false)
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, pageSize],
  )

  useEffect(() => {
    if (!query) {
      setStations([])
      setLoading(false)
      setHasMore(false)
      setError(null)
      return
    }
    void run(0, 'replace')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const loadMore = useCallback(() => {
    if (loading || loadingMore || !hasMore) return
    void run(stations.length, 'append')
  }, [loading, loadingMore, hasMore, stations.length, run])

  const reload = useCallback(() => void run(0, 'replace'), [run])

  return { stations, loading, loadingMore, error, hasMore, loadMore, reload }
}

function dedupe(list: RadioStation[]): RadioStation[] {
  const seen = new Set<string>()
  const out: RadioStation[] = []
  for (const s of list) {
    if (seen.has(s.id)) continue
    seen.add(s.id)
    out.push(s)
  }
  return out
}

/** Aggregate lists (countries / tags / languages / regions). */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): { data: T | null; loading: boolean; error: string | null } {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const genRef = useRef(0)
  const fnRef = useRef(fn)
  fnRef.current = fn

  useEffect(() => {
    const gen = ++genRef.current
    setLoading(true)
    setError(null)
    fnRef
      .current()
      .then((d) => {
        if (gen === genRef.current) setData(d)
      })
      .catch(() => {
        if (gen === genRef.current) setError('The radio directory is not answering right now.')
      })
      .finally(() => {
        if (gen === genRef.current) setLoading(false)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return { data, loading, error }
}

/** Debounce any value — used by global search and the AI prompt bar. */
export function useDebounced<T>(value: T, delay = 350): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(t)
  }, [value, delay])
  return debounced
}

/** Infinite-scroll sentinel: fires `onReach` when scrolled into view. */
export function useLoadMoreSentinel(onReach: () => void, active: boolean): (el: HTMLElement | null) => void {
  const obs = useRef<IntersectionObserver | null>(null)
  const cb = useRef(onReach)
  cb.current = onReach

  useEffect(() => {
    return () => {
      obs.current?.disconnect()
      obs.current = null
    }
  }, [])

  return useCallback(
    (el: HTMLElement | null) => {
      obs.current?.disconnect()
      if (!el || !active) return
      obs.current = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) cb.current()
        },
        { rootMargin: '400px' },
      )
      obs.current.observe(el)
    },
    [active],
  )
}
