# Contributing to ZenRadio AI

Thanks for taking the time to contribute. This project is a browser audio application, so the bar for a
change is slightly different from a typical web front end: it has to *sound* right and it has to *typecheck*.

## Getting set up

```bash
npm ci
npm run dev
```

Node 20+ and npm 10+ are required. There are no environment variables and no external services to
configure for local development.

## What to work on

- Bug reports and fixes are always welcome — include the browser and version, since Web Audio scheduling
  and HLS support differ between engines.
- For a new feature or a new voice type, open an issue first. The engine's API is deliberately small and
  changes to it affect every recipe in `src/data/catalog.ts`.
- Documentation and screenshot updates are welcome and need no design discussion.

## House rules

1. **TypeScript strict.** `npm run typecheck` must pass. No `any` in new code; if a type is genuinely
   unknowable, narrow it at the boundary instead of widening it everywhere.
2. **The engine owns the clock.** Never drive audio from `setInterval` or `requestAnimationFrame`. Queue
   ahead from the scheduler using `AudioContext.currentTime`.
3. **Dispose what you create.** Every `AudioNode`, `AnalyserNode` and event listener must be released on
   unmount; the app is expected to survive thousands of station switches without leaking voices.
4. **Determinism is a feature.** A track's seed must produce the same composition. Do not introduce
   `Math.random()` into the engine — use the seeded generator already provided.
5. **Respect reduced motion.** Palette and reveal animations must degrade when the user asks for
   reduced motion.
6. **No new heavy dependencies** without an issue discussing the bundle impact.

## Commit and pull request conventions

- Conventional commits: `feat:`, `fix:`, `docs:`, `refactor:`, `perf:`, `chore:`, `test:`.
- One logical change per pull request. Keep formatting-only changes separate.
- Describe the listening test in audio-related pull requests: which station, which voice, what you heard.
- Include before/after screenshots for interface changes.

## Review

Every pull request runs typecheck and a production build in CI. A maintainer reviews for correctness,
accessibility and audio quality before merging.
