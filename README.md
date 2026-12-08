<div align="center">

<img src="assets/banner.svg" alt="ZenRadio AI — generative radio, synthesized live in the browser" width="100%">

**A liquid-glass radio interface wrapped around a generative Web Audio engine.**
No audio files, no streams to buffer — every track is sequenced live in your browser.

[![CI](https://github.com/Sleigh-stack/ZenRadio-AI/actions/workflows/ci.yml/badge.svg)](https://github.com/Sleigh-stack/ZenRadio-AI/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-not%20selected-6b7280.svg)](#license)
[![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white)](https://vite.dev)
[![Web Audio](https://img.shields.io/badge/Web%20Audio-API-a78bfa)](https://developer.mozilla.org/docs/Web/API/Web_Audio_API)
[![Deploy](https://img.shields.io/badge/deploy-static%20hosting-22d3ee)]()

</div>

---

## Overview

ZenRadio AI is a music-application **front end and synthesizer in one**. The player does not fetch songs;
it *performs* them. Each track in the catalog is a recipe — tempo, root note, mode, energy, brightness,
swing, and a seed — and the engine schedules drums, pads, keys, bass, sub, bells, choir, strings and wind
into the Web Audio graph bar by bar.

That single design decision shapes the whole project: there is no buffering state, no bitrate, no
"track unavailable". A station is a tuning parameter; a mood is a filter over recipes; and asking for a
vibe with natural language produces a *newly composed* set rather than a search result list.

> **NOTE**
> Audio cannot start without a user gesture. Browsers suspend the `AudioContext` until the first
> click or tap — ZenRadio shows its own entry state for exactly this reason.

### At a glance

| | |
|---|---|
| **Interface** | React 19 + TypeScript (strict), liquid-glass design system, 16 ambient palettes |
| **Audio** | Custom bar-scheduled Web Audio synthesizer (10 voice types), live analyser |
| **Discovery** | Offline prompt lexicon mapping natural language → mood, mix, station sequence |
| **Radio** | Live directory search and HLS playback via hls.js |
| **State** | Zustand stores, persisted library/history, navigation stack |
| **Build** | Vite 7, zero runtime backend, deployable as static files |

---

## Table of contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Usage](#usage)
- [Project structure](#project-structure)
- [Dependencies](#dependencies)
- [Scripts](#scripts)
- [Contributing](#contributing)
- [Roadmap](#roadmap)
- [License](#license)

---

## Features

**Generative audio engine**

- Bar-scheduled synthesizer with ten voice types: pad, keys, pluck, bass, sub, drums, choir, bells, strings, wind.
- Per-track recipes control bpm, root, mode, energy, brightness, swing and a deterministic seed.
- Humanised timing and velocity so repeated playback never sounds mechanical.
- A live `AnalyserNode` drives the visualizer and the palette lerp.

**Discovery and radio**

- 12 live stations and 8 moods; selecting a station re-tunes the signal without interrupting playback.
- "Ask the Engine" — describe a vibe in plain language and receive a composed mix, a station sequence and a palette.
- Global radio directory search with HLS stream playback (`hls.js`) and station history.
- Recognition and now-playing providers behind interfaces, so the source can be swapped without touching UI.

**Interface**

- Full player ⇄ mini player with queue, seek, shuffle, repeat and "up next".
- 16 curated ambient palettes that lerp from the playing track into CSS custom properties, tinting every glass surface.
- Editorial home, explore, radio, discover, search and library views.
- Command palette (`Ctrl`/`⌘` + `K`), keyboard shortcuts (`Space`, `/`, `Esc`), mobile navigation.
- Likes, history and saved stations persisted locally.

---

## Screenshots

<div align="center">
<img src="assets/screenshots/home.png" alt="ZenRadio AI home — editorial hero, saved stations and the live global directory" width="100%">
<sub>The home view: editorial hero, engine-powered discovery, and the live global directory.</sub>
</div>

---

## Architecture

```mermaid
flowchart TB
  subgraph UI["Interface — React 19"]
    Pages["Pages<br/>Home · Explore · Radio · Discover · Search · Library"]
    Player["Player<br/>MiniPlayer · FullPlayer · Queue"]
    Palette["Palette layer<br/>16 ambient gradients → CSS variables"]
  end

  subgraph State["State — Zustand"]
    PlayerStore[("player store<br/>transport · queue · persisted")]
    LibraryStore[("library store<br/>likes · history · stations")]
    Nav["navigation stack"]
  end

  subgraph Engine["Generative core"]
    Recipes["catalog.ts<br/>tracks · stations · moods · recipes"]
    Sched["audio/engine.ts<br/>bar scheduler"]
    Voices["Voices<br/>pad · keys · pluck · bass · sub<br/>drums · choir · bells · strings · wind"]
    Analyser["AnalyserNode"]
  end

  subgraph Services["Services"]
    AI["services/ai.ts<br/>prompt → mix + sequence"]
    Radio["providers/radioBrowser.ts"]
    NP["providers/nowPlaying.ts"]
    Art["providers/artwork.ts"]
    HLS["hls.js"]
  end

  Pages --> State
  Player --> PlayerStore
  PlayerStore --> Sched
  Recipes --> Sched
  Sched --> Voices
  Voices --> Analyser
  Analyser --> Palette
  Analyser --> Player
  Pages --> AI
  AI --> Recipes
  Pages --> Radio
  Radio --> HLS
  Pages --> NP
  Pages --> Art
```

The engine is a scheduler, not a loop: a look-ahead timer queues the next bar into Web Audio's own clock,
so playback stays sample-accurate even when the main thread is busy painting glass panels.

---

## Getting started

### Requirements

| Requirement | Version |
|---|---|
| Node.js | 20 LTS or newer |
| npm | 10 or newer |
| Browser | Any current Chromium, Firefox or Safari (Web Audio + ES2022) |

### Install

```bash
git clone https://github.com/Sleigh-stack/ZenRadio-AI.git
cd ZenRadio-AI
npm ci
```

### Run

```bash
npm run dev        # http://localhost:5173
npm run build      # typecheck (tsc --noEmit) then production build to dist/
npm run preview    # serve the production build locally
```

> **TIP**
> `npm run typecheck` runs the compiler alone. It is the fastest signal while refactoring the engine or
> the store, and it is the same check CI runs.

---

## Configuration

ZenRadio AI needs **no environment variables, keys or accounts**. The prompt lexicon and the catalog are
local data; the radio directory is a public API and HLS is decoded client-side.

If you fork this project and want to point it somewhere else, the integration points are plain modules:

| File | Responsibility |
|---|---|
| `src/services/providers/radioBrowser.ts` | Radio directory search — swap the endpoint or add a proxy here |
| `src/services/providers/nowPlaying.ts` | Now-playing metadata resolution |
| `src/services/providers/artwork.ts` | Artwork resolution and fallbacks |
| `src/services/ai.ts` | Prompt → mood/mix composition; the offline lexicon lives here |

> **IMPORTANT**
> Keep any future API key on the server. A `VITE_`-prefixed variable is inlined into the client bundle
> and is public by definition.

---

## Usage

1. **Press play.** The engine starts composing from the current station's recipe.
2. **Change the station.** The signal re-tunes mid-bar; playback never stops.
3. **Ask the Engine.** Type a description such as *"rainy window, distant piano, 2am"* in the Discover
   view. You get a composed mix, a palette and a sequence of stations.
4. **Tune the world.** Use the radio directory to search live stations and play them through HLS.
5. **Keep what you like.** Likes, history and saved stations persist in local storage.

### Keyboard

| Keys | Action |
|---|---|
| `Space` | Play / pause |
| `/` | Focus search |
| `Esc` | Back / close overlay |
| `Ctrl` + `K` , `⌘` + `K` | Command palette |

---

## Project structure

```
ZenRadio-AI/
├── assets/
│   ├── banner.svg                 # project identity
│   └── screenshots/               # captured from the running app
├── scripts/
│   └── provider-smoke.mjs         # provider smoke check (plain Node, no test framework)
├── src/
│   ├── audio/engine.ts            # bar scheduler, voice graph, analyser
│   ├── components/
│   │   ├── layout/                # sidebar, topbar, command palette, mobile nav, ambience
│   │   ├── player/                # mini player, full player, recognition
│   │   └── ui/                    # artwork, buttons, icons, sliders, visualizer, toasts
│   ├── data/
│   │   ├── catalog.ts             # artists, albums, tracks, stations, moods, recipes
│   │   ├── palettes.ts            # curated ambient palettes + lerp
│   │   └── taxonomy.ts            # moods, genres and filter vocabulary
│   ├── hooks/                     # palette, live badge, player clock, stations
│   ├── pages/                     # one component per view + PageRouter
│   ├── services/
│   │   ├── ai.ts                  # prompt → composition
│   │   ├── providers/             # radio directory, artwork, now-playing, filtering
│   │   ├── radio/                 # stream handling
│   │   └── recognition/           # audio recognition seam
│   ├── store/                     # player + library (Zustand, persisted)
│   ├── styles/                    # liquid-glass design system
│   ├── App.tsx
│   └── main.tsx
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Dependencies

**Runtime** — `react` 19, `react-dom` 19, `zustand` 5 (state + persistence), `framer-motion` 12 (motion),
`hls.js` 1.7 (HLS stream playback).

**Build** — `vite` 7, `typescript` 5.9 (strict), `@vitejs/plugin-react`, `@types/react`, `@types/react-dom`.

**System** — a modern desktop or mobile browser. No GPU requirement: the visualizer is a 2D canvas, and all
synthesis is CPU-side Web Audio.

---

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Vite dev server with HMR |
| `npm run build` | Typecheck with `tsc --noEmit`, then build to `dist/` |
| `npm run preview` | Serve `dist/` |
| `npm run typecheck` | TypeScript only |
| `node scripts/provider-smoke.mjs` | Smoke-check the external provider endpoints |

---

## Contributing

Issues and pull requests are welcome. Read [`CONTRIBUTING.md`](CONTRIBUTING.md) first — it covers the
branch/commit conventions, the typecheck gate, and the house style for the audio engine.

> **WARNING**
> Changes to `src/audio/engine.ts` are audible. Describe what you listened to in the pull request;
> a green typecheck says nothing about whether a voice still sounds right.

---

## Roadmap

- [ ] Persist full queue and playback position across reloads
- [ ] Optional offline model endpoint for discovery (server-held key, streaming responses)
- [ ] MIDI export of a composed session
- [ ] Additional voice packs behind a registry so engines stay swappable
- [ ] Automated audio regression check (render a fixed seed to PCM and compare)

---

## License

No license has been chosen for this repository yet, so all rights are reserved by default. If you plan to
reuse or contribute to the code, open an issue and a license can be selected explicitly.

---

<div align="center">
<sub>Built by <a href="https://github.com/Sleigh-stack">Vedant</a> · audio and interface by hand, not by template.</sub>
</div>
