import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { WordReveal } from '../components/ui/TextReveal'
import { Artwork } from '../components/ui/Artwork'
import { StationRow } from '../components/ui/StationCards'
import { PlayButton, GhostButton } from '../components/ui/Buttons'
import { IconSearch, IconSparkle, IconGlobe, IconAlert, IconRefresh, IconClock } from '../components/ui/Icons'
import { usePlayer, type PlayContext } from '../store/player'
import { useLibrary } from '../store/library'
import { useUI } from '../store/ui'
import { ALL_TRACKS, ALL_ALBUMS, ALL_ARTISTS, getArtist, getAlbum } from '../data/catalog'
import { composeFromPrompt } from '../services/ai'
import { parseRadioIntent, intentToQuery } from '../services/radio/intent'
import { useDebounced, useStations } from '../hooks/useStations'
import { StatePanel } from './Explore'
import type { Track } from '../lib/types'

/* ============================================================
   ZENRADIO-AI · SEARCH
   One field, two worlds: live stations from the global directory
   and the Engine's own catalog — plus a natural-language reading
   of the query (country, city, genre, language, era).
   ============================================================ */

const WORLD_HINTS = ['Tokyo', 'Berlin techno', 'Hindi news', 'French classical', 'K-pop', '80s rock', 'Sports USA', 'Arabic quran']

export function SearchPage() {
  const [q, setQ] = useState('')
  const playTrack = usePlayer((s) => s.playTrack)
  const playStations = usePlayer((s) => s.playStations)
  const navigate = useUI((s) => s.navigate)
  const history = useLibrary((s) => s.history)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const query = q.trim()
  const lowered = query.toLowerCase()
  const debounced = useDebounced(query, 380)

  /* ————— World stations (real directory) ————— */
  const worldIntent = useMemo(() => (debounced.trim().length >= 2 ? parseRadioIntent(debounced) : null), [debounced])
  const worldQuery = useMemo(() => {
    if (!debounced || debounced.trim().length < 2) return null
    if (worldIntent?.structured) return intentToQuery(worldIntent, 14)
    return { text: debounced.trim(), limit: 14, order: 'votes' as const }
  }, [debounced, worldIntent])

  const world = useStations(worldQuery, 14)
  const searching = debounced.trim().length >= 2 && (world.loading || debounced !== query)

  /* ————— Engine catalog ————— */
  const trackHits = useMemo<Track[]>(
    () =>
      lowered.length < 2
        ? []
        : ALL_TRACKS.filter(
            (t) => t.title.toLowerCase().includes(lowered) || t.tags.some((tag) => tag.includes(lowered)),
          ).slice(0, 8),
    [lowered],
  )
  const albumHits = useMemo(
    () => (lowered.length < 2 ? [] : ALL_ALBUMS.filter((a) => a.title.toLowerCase().includes(lowered)).slice(0, 5)),
    [lowered],
  )
  const artistHits = useMemo(
    () =>
      lowered.length < 2
        ? []
        : ALL_ARTISTS.filter(
            (a) => a.name.toLowerCase().includes(lowered) || a.genres.some((g) => g.toLowerCase().includes(lowered)),
          ).slice(0, 5),
    [lowered],
  )

  const engineHits = trackHits.length + albumHits.length + artistHits.length
  const nothingAnywhere = lowered.length >= 2 && !searching && world.stations.length === 0 && engineHits === 0

  const playTracks = (tracks: Track[], label: string) => {
    if (tracks.length === 0) return
    const ctx: PlayContext = { type: 'search', id: label, title: label }
    void playTrack(tracks[0].id, tracks.map((t) => t.id), ctx)
  }

  return (
    <div>
      <div className="page-hero">
        <WordReveal as="h1" text="Search" className="t-hero" />
        <p className="t-body t-dim t-pretty" style={{ maxWidth: 560, marginBottom: 12 }}>
          Stations from every country, or the Engine's own catalog. Try a city, a language, a genre — or “Hindi news”.
        </p>
        <div style={{ position: 'relative', maxWidth: 760 }}>
          <IconSearch size={18} style={{ position: 'absolute', left: 22, top: 20, color: 'var(--ink-low)', zIndex: 1 }} />
          <input
            ref={inputRef}
            className="search-page-input"
            style={{ paddingLeft: 52 }}
            placeholder="Cities, countries, genres, languages, stations, tracks…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search"
          />
        </div>
        {query.length < 2 && (
          <div className="chip-row" style={{ marginTop: 14 }}>
            {WORLD_HINTS.map((h) => (
              <button key={h} className="chip" onClick={() => setQ(h)}>{h}</button>
            ))}
          </div>
        )}
      </div>

      {/* ————— Results ————— */}
      {lowered.length >= 2 && (
        <>
          {worldIntent && worldIntent.chips.length > 0 && (
            <div className="row g8 wrap" style={{ marginBottom: 12, alignItems: 'center' }}>
              <span className="t-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <IconSparkle size={12} style={{ color: 'var(--gold)' }} /> INTERPRETED AS
              </span>
              {worldIntent.chips.map((c, i) => (
                <span key={`${c}-${i}`} className="tag-pill gold">{c}</span>
              ))}
            </div>
          )}

          <div className="search-grid">
            {/* World stations */}
            <div className="search-col">
              <div className="t-label row g8" style={{ padding: '8px 10px', alignItems: 'center' }}>
                <IconGlobe size={13} /> Live stations worldwide
                {world.stations.length > 0 && <span className="dim-sep">·</span>}
                {world.stations.length > 0 && <span>{world.stations.length}{world.hasMore ? '+' : ''} found</span>}
              </div>

              {searching && (
                <div className="col g8" style={{ padding: '4px 0' }}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="glass skeleton-row" style={{ animationDelay: `${i * 60}ms` }}>
                      <div className="sk-logo shimmer" style={{ width: 44, height: 44 }} />
                      <div className="col g6 grow">
                        <div className="sk-line shimmer" style={{ width: `${50 + ((i * 11) % 34)}%` }} />
                        <div className="sk-line shimmer short" style={{ width: `${26 + ((i * 7) % 22)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {!searching && world.error && (
                <StatePanel
                  icon={<IconAlert size={17} />}
                  title="Directory unreachable"
                  body={world.error}
                  action={<GhostButton onClick={world.reload}><IconRefresh size={14} /> Retry</GhostButton>}
                />
              )}

              {!searching && !world.error && world.stations.length === 0 && (
                <div className="empty-state" style={{ padding: '26px 10px' }}>
                  <div className="es-icon"><IconGlobe size={19} /></div>
                  <div className="t-h3">No live stations matched</div>
                  <div className="t-sub t-pretty" style={{ maxWidth: 360 }}>
                    The directory has nothing live for “{query}” right now. Try a country, a language, or a wider genre.
                  </div>
                </div>
              )}

              {!searching &&
                world.stations.map((s, i) => (
                  <StationRow
                    key={s.id}
                    station={s}
                    index={i}
                    onPlay={(st) =>
                      void playStations([st, ...world.stations.filter((x) => x.id !== st.id)], 0, {
                        type: 'search',
                        id: query,
                        title: `Search · ${query}`,
                      })
                    }
                  />
                ))}

              {!searching && world.hasMore && (
                <GhostButton onClick={world.loadMore} style={{ marginTop: 10 }}>
                  {world.loadingMore ? 'Tuning more…' : 'Load more stations'}
                </GhostButton>
              )}
            </div>

            {/* Engine catalog */}
            <div className="search-col">
              {trackHits.length > 0 && (
                <>
                  <div className="t-label" style={{ padding: '8px 10px' }}>Engine tracks · {trackHits.length}</div>
                  {trackHits.map((t, i) => (
                    <motion.button
                      key={t.id}
                      className="search-track-row"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.04, duration: 0.4 }}
                      onClick={() => playTracks(trackHits, 'Search results')}
                    >
                      <span className="st-artwork">
                        <Artwork palette={t.palette} seed={t.albumId} radius={10} />
                      </span>
                      <span className="col g4" style={{ textAlign: 'left', minWidth: 0 }}>
                        <span className="t-h3 ellipsis">{t.title}</span>
                        <span className="t-sub ellipsis">{getArtist(t.artistId)?.name} · {getAlbum(t.albumId)?.title}</span>
                      </span>
                      <PlayButton playing={false} size={32} onClick={() => playTracks([t], t.title)} />
                    </motion.button>
                  ))}
                </>
              )}

              {artistHits.length > 0 && (
                <>
                  <div className="t-label" style={{ padding: '16px 10px 6px' }}>Artists</div>
                  <div className="hrow" style={{ gridAutoColumns: 'minmax(140px, 1fr)', paddingTop: 4 }}>
                    {artistHits.map((a) => (
                      <button key={a.id} className="artist-cell" onClick={() => navigate({ name: 'artist', id: a.id })}>
                        <Artwork palette={a.palette} seed={a.id} size={72} radius={999} />
                        <span className="artist-name">{a.name}</span>
                        <span className="t-sub" style={{ fontSize: 11 }}>{a.genres[0]}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {albumHits.length > 0 && (
                <>
                  <div className="t-label" style={{ padding: '16px 10px 6px' }}>Albums</div>
                  {albumHits.map((a) => {
                    const ar = getArtist(a.artistId)
                    return (
                      <button key={a.id} className="feature-cell" onClick={() => navigate({ name: 'album', id: a.id })} style={{ marginBottom: 8 }}>
                        <Artwork palette={a.palette} seed={a.id} size={48} radius={12} />
                        <span className="fc-meta grow">
                          <span className="t-h3 ellipsis">{a.title}</span>
                          <span className="t-sub ellipsis">{ar?.name} · {a.year} · {a.trackIds.length} tracks</span>
                        </span>
                      </button>
                    )
                  })}
                </>
              )}

              {!searching && engineHits === 0 && world.stations.length > 0 && (
                <div className="t-sub" style={{ padding: '10px 10px 0', opacity: 0.8 }}>
                  No Engine catalog matches — the live stations on the left are the real answer.
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ————— Natural-language fallback ————— */}
      <AnimatePresence>
        {nothingAnywhere && (
          <motion.div
            initial={{ opacity: 0, y: 20, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.5 }}
            className="glass glass-tinted ai-session"
          >
            <div className="session-badge"><i /> Reads like a feeling</div>
            <div className="row g14 wrap" style={{ marginTop: 6 }}>
              <div className="grow" style={{ minWidth: 240 }}>
                <div className="t-h2">“{query}”</div>
                <p className="t-sub t-pretty" style={{ marginTop: 6 }}>
                  Nothing live matched directly. The Engine can read it as a mood and search the whole directory again.
                </p>
              </div>
              <GhostButton
                className="primary"
                onClick={() => {
                  const res = composeFromPrompt(query)
                  const ctx: PlayContext = { type: 'ai', id: query, title: res.title, palette: res.palette }
                  void playTrack(res.trackIds[0], res.trackIds, ctx)
                  navigate({ name: 'discover' })
                }}
              >
                <IconSparkle size={15} /> Ask the Engine
              </GhostButton>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ————— Empty state ————— */}
      {lowered.length < 2 && (
        <>
          {history.length > 0 && (
            <>
              <div className="t-label" style={{ padding: '6px 10px 10px' }}>Recent listening</div>
              <div className="search-col">
                {history.slice(0, 5).map((h) => {
                  const t = ALL_TRACKS.find((x) => x.id === h.trackId)
                  if (!t) return null
                  return (
                    <button key={h.trackId} className="search-track-row" onClick={() => playTracks([t], 'Recent')}>
                      <span className="st-artwork"><Artwork palette={t.palette} seed={t.albumId} radius={10} /></span>
                      <span className="col g4" style={{ textAlign: 'left', minWidth: 0 }}>
                        <span className="t-h3 ellipsis">{t.title}</span>
                        <span className="t-sub ellipsis">{getArtist(t.artistId)?.name}</span>
                      </span>
                      <span className="t-sub t-faint hidden-mobile" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <IconClock size={12} /> {h.contextTitle}
                      </span>
                      <PlayButton playing={false} size={32} onClick={() => playTracks([t], t.title)} />
                    </button>
                  )
                })}
              </div>
            </>
          )}
          <div className="empty-state" style={{ paddingTop: history.length ? 40 : 80 }}>
            <div className="es-icon"><IconSearch size={22} /></div>
            <div className="t-h3">Search the whole world</div>
            <div className="t-sub t-pretty" style={{ maxWidth: 460 }}>
              “Tokyo”, “Berlin techno”, “Hindi news”, “French classical”, “K-pop” — or any station name. Countries,
              languages and genres are all understood.
            </div>
          </div>
        </>
      )}
      <div style={{ height: 40 }} />
    </div>
  )
}
