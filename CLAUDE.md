# CLAUDE.md

Guidance for Claude Code working in this repository.

## Project

Browser-based, cinematic nuclear war simulation (Mode A: scripted playback). It shows a dark command-center UI around a high-detail world map, with 7 fictional-but-realistic scenarios (5 real states, 2 fictional blocs; the list filter switches between "Real only" and "Mixed"). It uses real GHSL ~1 km population data and physics-based effect ranges.

- Design (Hungarian, source of truth for intent): `docs/superpowers/specs/2026-12-06-atomic-war-simulation-design.md`
- Implementation plan (English, task-by-task): `docs/superpowers/plans/2026-12-06-atomic-war-simulation.md`
- Future phases: Mode B (interactive command mode), 3D globe view. Do not build them unless asked, but do not block them either.

## Commands

```bash
npm install
npm run data        # fetch + preprocess Natural Earth and GHSL into public/data (gitignored)
npm run dev         # Vite dev server
npm test            # Vitest
npm run build       # tsc --noEmit && vite build
```

## Architecture

- `src/sim/`: pure, deterministic core. `computeState(expanded, casualties, t)` must give identical output whether `t` is reached by playback or by seeking. No DOM, no randomness except the seeded `mulberry32`.
- `src/sim/params.ts`: every model constant, each with a source comment. Change a constant there, never inline.
- `src/sim/casualtyEngine.ts` runs in `src/workers/casualty.worker.ts`. It precomputes per-detonation impacts once per scenario; the timeline sums them by time.
- `src/render/`: deck.gl only (no MapLibre). Keep layers projection-agnostic so they carry over to `GlobeView` later.
- `src/ui/`: vanilla TypeScript DOM; `src/i18n/`: EN (default) / DE / HU dictionaries.
- `src/scenarios/`: scenario data; real-world arsenal numbers in `arsenals.ts` (FAS 2025, rounded).

## Rules

- **Trilingual always.** Every user-visible string goes through `t()` / `loc()`, with EN, DE and HU added in the same change. The i18n completeness test must pass. The default locale is English.
- **Every warhead is rendered and counted.** Map and counters must agree.
- **No runtime network requests** beyond the app's own origin (no CDNs, tile or glyph servers). Fonts are bundled.
- Performance budget: 60 fps on an Apple Silicon MacBook with ~3000 animated objects. Avoid per-frame allocations in render paths.
- Tone: sombre and documentary. Never gamified or glorifying. Visuals are original and must not copy the *Trinity* series.
- Scenarios rely on plausible public knowledge, not real war plans. Keep the methodology panel truthful about approximations.
- TDD for `src/sim`, `src/data`, `src/i18n`. Verify render/UI work in the browser (screenshots or GIF) before claiming done.
- Never commit generated data (`public/data/`, `data-raw/`). Tests use fixtures in `tests/fixtures/`.
- Attribution is required for GHSL (CC BY 4.0). Keep it in README and the Methodology panel.

## Commits

- Commits are authored solely by the repository owner (git config identity). **Never** add `Co-Authored-By` trailers, "Generated with Claude Code" lines, or any mention of Claude/Anthropic/AI in commit messages, PR titles or PR bodies.
