# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] — 2026-05-24

### Added

- Generative Web Audio engine: bar scheduler with pad, keys, pluck, bass, sub, drums, choir, bells, strings
  and wind voices, driven by per-track recipes and deterministic seeds.
- Twelve live stations and eight moods; station switching re-tunes without interrupting playback.
- Offline prompt lexicon ("Ask the Engine") that composes a mix, station sequence and palette from a
  natural-language vibe.
- Full and mini player with queue, seek, shuffle, repeat and up-next.
- Sixteen ambient palettes that lerp from the playing track into CSS custom properties.
- Editorial home, explore, radio, discover, search and library views.
- Command palette and keyboard shortcuts; mobile navigation.
- HLS stream playback and radio-directory search through provider modules.
- Persisted likes, history and saved stations.

### Changed

- Replaced the original single-file Python prototype with a TypeScript application. The rewrite keeps the
  name and the premise; it shares no code with the prototype.

[1.0.0]: https://github.com/Sleigh-stack/ZenRadio-AI/releases/tag/v1.0.0
