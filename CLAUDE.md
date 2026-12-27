# CLAUDE.md

Guidance for Claude Code working in this repository.

## Project

Browser-based, cinematic nuclear war simulation (Mode A: scripted playback). It shows a dark command-center UI around a high-detail world map, with 9 scenarios (5 fictional-but-realistic with real states, 2 fictional blocs, 2 historical what-ifs of 1962 and 1983; the list filter switches between "Real only" and "Mixed"). It uses real GHSL ~1 km population data and physics-based effect ranges.

- Design (Hungarian, source of truth for intent): `docs/superpowers/specs/2026-12-06-atomic-war-simulation-design.md`
- Implementation plan (English, task-by-task): `docs/superpowers/plans/2026-12-06-atomic-war-simulation.md`
- Mode B (interactive Decision mode) is implemented; spec: `docs/superpowers/specs/2026-12-10-mode-b-decision-design.md` (Hungarian).
- 3D globe view is implemented (deck.gl `_GlobeView`, Map / Globe switch over the map, saved in `localStorage`).
- Scenario editor and shareable links are implemented; spec: `docs/superpowers/specs/2026-12-15-scenario-editor-links-design.md` (Hungarian). Every roadmap item is done.

## Commands

```bash
npm install
npm run data        # fetch + preprocess Natural Earth and GHSL into public/data (gitignored)
npm run dev         # Vite dev server
npm test            # Vitest
npm run benchmark   # model vs published studies on the real data (needs npm run data); rewrites src/data/benchmarkResults.ts
npm run e2e         # Playwright end-to-end (Chromium; data served from e2e/fixtures.ts, no public/data needed)
npm run build       # tsc --noEmit && vite build
```

## Architecture

- `src/sim/`: pure, deterministic core. `computeState(expanded, casualties, t)` must give identical output whether `t` is reached by playback or by seeking. No DOM, no randomness except the seeded `mulberry32`.
- `src/sim/params.ts`: every model constant, each with a source comment. Change a constant there, never inline.
- `src/sim/casualtyEngine.ts` runs in `src/workers/casualty.worker.ts`. It precomputes per-detonation impacts once per scenario; the timeline sums them by time.
- `src/render/`: deck.gl only (no MapLibre). Layers must work in both projections. `src/render/globe.ts` holds the globe helpers: `GLOBE_EXTENSIONS` (far-side culling for layers drawn with `depthCompare: 'always'`; attach it to every top-level layer, and merge `GLOBE_HORIZON_INJECT` with `mergeInject` in layers that replace `shaders.inject`), lofted trajectories (`loftedPath`, `altitudeAt`, drawing-only altitudes) and `onNearSide` for screen-space UI (popup, picking).
- `src/ui/`: vanilla TypeScript DOM; `src/i18n/`: EN (default) / DE / HU dictionaries.
- Phones and tablets (under 1200 px, media queries at the end of `src/styles/main.css`): the map fills the screen and one side panel at a time opens over it from `src/ui/mobileNav.ts` (`data-mpanel` on the root). The decision flow moves between them through `AppHandle.showMobilePanel` / `mobileAttention`. Wide screens are unchanged.
- Fallout extras in `casualtyEngine.ts`: `scenario.shelter` moves every sheltered person one band milder (`FALLOUT_SHELTERED_BAND`); `falloutLaterDeaths` (days 3–14, `FALLOUT_LATER_DEATH`, summed by `falloutLaterAt`) is shown under the counters, never in them. Fire areas (`fireRadiusKm` in `effects.ts`) are drawn by the `fires` sim layer.
- Accessibility: `src/ui/displayPrefs.ts` (Display section: reduced motion and high contrast, defaulting to the system settings, applied as root classes and read by `createFx`), `src/ui/liveSummary.ts` (hidden polite live region with the counters, on pause or at most every 8 s).
- `src/scenarios/`: one file per scenario (`india-pakistan`, `nato-russia`, `false-alarm`, `taiwan-strait`, `global-exchange` real; `north-pact-2040`, `fractured-world-2047` fictional; `cuba-1962`, `petrov-1983` historical what-ifs with `historical: true`, the forces of their year from `HIST_*` in `places.ts`, sources in the file header and the closing caption, and a closing caption on what happened in reality), registered in `index.ts` (`SCENARIOS`, `DEFAULT_SCENARIO_ID = 'india-pakistan'`, filter helpers). Real-world arsenal numbers are in `arsenals.ts` (FAS 2025, rounded), named places in `places.ts`.
- `src/scenarios/build.ts`: shared helpers for writing scenarios: `L` (EN/DE/HU text), `H`, `wave()` (expands strike waves into one launch event per warhead), `city()`/`field()`, `count()`, `ballistic()`/`nearest()` and the `SRBM_MAX_KM`/`ICBM_MIN_KM` range classes. Use them instead of hand-writing events.
- `src/decision/`: Mode B engine, pure and deterministic like `src/sim`. `playGame(crisis, sideId, decisions)` returns a `GameRun` holding an ordinary `Scenario` (so `expandScenario` and `computeState` apply unchanged) plus the pending decision point. The only randomness is `mulberry32` seeded per round by `decisionSeed(crisis.seed, decisions up to that round)`; wall-clock time never enters the sim or the seed, and a timeout is stored as an ordinary hold decision. `ladder.ts` (six levels, availability), `adversary.ts` (rule-based, doctrine parameters, one draw per answer), `strikes.ts` (scripted full strike, city counting, viewer picks), `crises/` (four crises: `false-alarm`, `india-pakistan`, `taiwan-strait`, `nato-russia`; each has an opening, target sets, weapons and doctrines). No score, win or lose wording anywhere; the viewer never selects cities.
- `src/ui/decision/`: Mode B UI (crisis panel, decision dialog, target picker, review panel, controller). Vanilla TypeScript DOM, trilingual via `t()`; the review compares with a path of holding at every point.
- `src/scenarios/variant.ts`: the editor's what-if variants of a registry scenario (`applyVariant`: share of each actor's launches, yield %, burst override, wind, sheltering from fallout). Pure; the default variant returns the scenario itself, so the regression pin is untouched. A variant never adds targets or moves aim points: the editor must not become a target picker (Mode B anti-goal).
- `src/ui/comparePanel.ts`: "Compared with the original" in the right panel while a variant is on screen: the original's counters (its own casualty worker run, cached per scenario, `statsAt` in `src/sim/timeline.ts`) next to the variant's at the same `t`. Plain differences only, no "saved" wording.
- `src/ui/report.ts`: the Report button's printable report (`buildReport` builds it from `ReportData`, `printReport` mounts it in `.print-report` and calls `window.print`; print styles in `main.css` hide the app). Data comes from `reportData()` in `app.ts`; a scenario's own `sources` are listed too. No PDF library: the print dialog saves PDFs.
- `src/ui/shareLink.ts`: link state in the URL fragment (`#s=…` playback with variant and time, `#c=…&side=…&d=…` a Decision run; either may add `&g=<estimate>&gy=<years>` for the global-effects map). Parsing is strict (ids `[a-z0-9-]`, actor ids may be camelCase; values only from the editor's steps); decisions are replayed through `playablePrefix` (`src/decision/game.ts`), never trusted.
- `src/sim/global.ts`: global long-term effects (soot, cooling over the years, people at risk of famine) as low/central/high ranges from the people in burned areas (`DetonationImpact.firePop`, summed by `burnedPopAt` in `src/sim/timeline.ts`), fitted to published studies (constants in `params.ts`). `src/ui/globalPanel.ts` shows them with the reasons for the range; `src/render/globalLayer.ts` draws the schematic regional cooling (`regionalGrid`, normalised to the global mean) as one bitmap, only when its inputs change. Never part of the counters; the map is labelled schematic. The compare panel and the Decision review show the central estimates for both paths.
- Country of ground zero: the worker loads `countries-50m.json` and passes `countryOf` (`src/data/countryLookup.ts`) to `computeCasualties`; each `DetonationImpact` has `iso`. `scenario.populationYear` (only the historical what-ifs) scales each detonation's people by `popScale` (`src/sim/period.ts`, ratios in `src/data/countryStats.ts`, generated by `npm run country-stats` from the World Bank API; committed, the app never fetches it). The famine estimate scales with `worldPop(year)`.
- Health care and buildings: impacts carry `severePop` (≥ 5 psi) and `moderatePop` (2–5 psi), each cell counted once in its worst class; `countryTotalsAt` (timeline) sums by country, `src/sim/health.ts` turns that into beds lost, injured per remaining bed and physicians hit (`BEDS_LOST_SHARE`), shown by `src/ui/healthPanel.ts` and in the report. Never part of the counters.
- Published-study comparison: `src/data/benchmarks.ts` (cases and published figures) and `src/data/benchmarkResults.ts` (generated by `npm run benchmark`, i.e. `tests/benchmarks/published.test.ts` with `AWS_PUBLISHED=1` on the real data in `public/data`). Rerun it after any change to the casualty model, the effects or the scenarios it uses (india-pakistan, nato-russia, global-exchange), and commit the regenerated file; `tests/benchmarks/physics.test.ts` checks the radii and that every case has a value.
- `src/workers/casualtySession.ts`: one persistent casualty worker that keeps decoded population tiles between requests. It serves full recomputation after each decision (superseded requests reject with `superseded`) and single-warhead `estimate()` for target previews.
- Regression pin: `tests/scenarios/regression.test.ts` pins the India–Pakistan expansion (250 warheads, 12,050 kt, FNV-1a hash of every warhead). If a scenario or `expand` change is intended, update the pin in the same commit and say why.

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
