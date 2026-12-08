import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { RadioStation } from '../services/providers/types'

/* ============================================================
   ZENRADIO-AI · LIBRARY
   Likes, follows, saved stations (Engine + global radio), and
   listening history.
   ============================================================ */

export interface HistoryEntry {
  trackId: string
  at: number
  contextTitle: string
}

export interface RadioHistoryEntry {
  station: RadioStation
  at: number
  contextTitle: string
}

interface LibraryState {
  likedTracks: string[]
  savedAlbums: string[]
  followedArtists: string[]
  savedStations: string[]
  history: HistoryEntry[]
  /** Real global radio stations saved by the listener. */
  savedRadioStations: RadioStation[]
  /** Recently listened live stations (most recent first). */
  radioHistory: RadioHistoryEntry[]

  toggleLike: (trackId: string) => void
  isLiked: (trackId: string) => boolean
  toggleAlbum: (albumId: string) => void
  toggleArtist: (artistId: string) => void
  toggleStation: (stationId: string) => void
  toggleRadioStation: (station: RadioStation) => void
  isRadioStationSaved: (id: string) => boolean
  recordPlay: (trackId: string, contextTitle: string) => void
  recordRadioPlay: (station: RadioStation, contextTitle: string) => void
  clearHistory: () => void
  clearRadioHistory: () => void
}

const MAX_HISTORY = 60
const MAX_RADIO_HISTORY = 40
const MAX_SAVED_STATIONS = 150

export const useLibrary = create<LibraryState>()(
  persist(
    (set, get) => ({
      likedTracks: [],
      savedAlbums: [],
      followedArtists: [],
      savedStations: [],
      history: [],
      savedRadioStations: [],
      radioHistory: [],

      toggleLike: (trackId) =>
        set((s) => ({
          likedTracks: s.likedTracks.includes(trackId)
            ? s.likedTracks.filter((x) => x !== trackId)
            : [trackId, ...s.likedTracks],
        })),
      isLiked: (trackId) => get().likedTracks.includes(trackId),
      toggleAlbum: (albumId) =>
        set((s) => ({
          savedAlbums: s.savedAlbums.includes(albumId)
            ? s.savedAlbums.filter((x) => x !== albumId)
            : [albumId, ...s.savedAlbums],
        })),
      toggleArtist: (artistId) =>
        set((s) => ({
          followedArtists: s.followedArtists.includes(artistId)
            ? s.followedArtists.filter((x) => x !== artistId)
            : [artistId, ...s.followedArtists],
        })),
      toggleStation: (stationId) =>
        set((s) => ({
          savedStations: s.savedStations.includes(stationId)
            ? s.savedStations.filter((x) => x !== stationId)
            : [stationId, ...s.savedStations],
        })),

      toggleRadioStation: (station) =>
        set((s) => {
          const exists = s.savedRadioStations.some((x) => x.id === station.id)
          if (exists) return { savedRadioStations: s.savedRadioStations.filter((x) => x.id !== station.id) }
          return { savedRadioStations: [station, ...s.savedRadioStations].slice(0, MAX_SAVED_STATIONS) }
        }),
      isRadioStationSaved: (id) => get().savedRadioStations.some((x) => x.id === id),

      recordPlay: (trackId, contextTitle) =>
        set((s) => ({
          history: [
            { trackId, at: Date.now(), contextTitle },
            ...s.history.filter((h) => h.trackId !== trackId),
          ].slice(0, MAX_HISTORY),
        })),

      recordRadioPlay: (station, contextTitle) =>
        set((s) => ({
          radioHistory: [
            { station, at: Date.now(), contextTitle },
            ...s.radioHistory.filter((h) => h.station.id !== station.id),
          ].slice(0, MAX_RADIO_HISTORY),
        })),

      clearHistory: () => set({ history: [] }),
      clearRadioHistory: () => set({ radioHistory: [] }),
    }),
    { name: 'zenradio.library.v1' },
  ),
)

/** Call when an engine track actually starts playing (from engine bridge). */
export function trackStarted(trackId: string, contextTitle: string) {
  useLibrary.getState().recordPlay(trackId, contextTitle)
}

/** Call when a live station starts streaming. */
export function stationStarted(station: RadioStation, contextTitle: string) {
  useLibrary.getState().recordRadioPlay(station, contextTitle)
}
