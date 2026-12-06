# Atomic War Simulation (Mode A: cinematic playback) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A browser-based, cinematic, data-driven nuclear war simulation: a command-center UI around a high-detail dark world map on which 7 fictional-but-realistic scenarios play back on a scrubbable timeline, with real (GHSL ~1 km) population data and physics-based effect ranges. Trilingual: EN (default), DE, HU.

**Architecture:** A pure, deterministic simulation core (`state = computeState(expandedScenario, casualtyResult, t)`) is independent of rendering. Casualties are precomputed once per scenario in a Web Worker against ~1 km population tiles (cell-exact, continuous dose–response), producing per-detonation increments that the timeline sums by time. Rendering is deck.gl only (MapView now, GlobeView later) driven by the state; the UI is vanilla TypeScript.

**Tech Stack:** Vite, TypeScript (strict), deck.gl 9 (`@deck.gl/core`, `@deck.gl/layers`, `@deck.gl/geo-layers`), Vitest, Node scripts for data (`geotiff`, `mapshaper`, `pngjs`).

**Spec:** `docs/superpowers/specs/2026-12-06-atomic-war-simulation-design.md` (Hungarian). Executors read both.

## Global Constraints

- Client-only static web app; `npm run dev` runs locally; no backend, no external tile/glyph/CDN requests at runtime.
- Languages: **English (default), German, Hungarian**. Every user-visible string (UI, scenario texts, captions, event log, methodology, disclaimer) exists in all three; language switch in the top bar, persisted in `localStorage` key `aws.locale`; numbers/dates via `Intl`. A missing translation is a test failure.
- Tone: sombre, documentary. No glorifying/gamified copy.
- Visuals are original; do not imitate the *Trinity* series' imagery.
- Performance: 60 fps on an Apple Silicon MacBook (integrated GPU, Chrome/Safari) with ~3000 simultaneously animated objects. Quality toggle **High / Normal** (High enables post-processing-like effects: scanlines, shake, extra glow).
- Min viewport 1280×720, desktop-first.
- Data licences: Natural Earth (public domain), GHSL GHS-POP (CC BY 4.0, attribution shown in Methodology + README).
- Every warhead in a scenario is rendered and counted; map and counters always agree.
- Determinism: same scenario + same `t` ⇒ identical state, whether reached by playing or seeking.
- Audio off by default.
- Generated data (`public/data/**`) is not committed; `npm run data` regenerates it. Tests use small in-repo fixtures.

## Review Focus

1. **Antimeridian-crossing trajectories and plumes** (US↔China/Russia over the Pacific): paths must not streak across the whole map. → Task 6 test `unwrapPath keeps consecutive longitudes within 180°`.
2. **Seeking backward/forward or jumping to the end** must yield exactly the counters of continuous playback. → Task 7 test `seek equals playthrough`.
3. **Detonations over ocean or on missing population tiles** must give 0 deaths, not NaN or a crash. → Task 10 test `ocean detonation yields zero and no NaN`.
4. **Many warheads on the same city** must never kill more people than live there. → Task 10 test `deaths never exceed population under 50 overlapping bursts`.
5. **Switching language mid-playback** updates captions, log, and number formats without resetting time. → Task 13 test `locale change re-renders without seeking`.

---

## File Structure

```
index.html
package.json, tsconfig.json, vite.config.ts        # vitest config lives in vite.config.ts
src/
  main.ts                    # bootstrap: i18n → splash → app
  i18n/index.ts              # t(), setLocale(), getLocale(), onLocaleChange(), fmtNumber(), fmtDuration(), loc()
  i18n/en.ts de.ts hu.ts     # dictionaries; de/hu typed as `Dict` = typeof en
  sim/types.ts               # all shared sim types
  sim/geo.ts                 # haversine, bearing, destination, greatCircle, unwrapPath, cellAreaKm2
  sim/params.ts              # every model constant (documented, cited)
  sim/effects.ts             # overpressure, thermal, initial radiation, radii
  sim/casualty.ts            # dose–response, cell-state update
  sim/fallout.ts             # wind, plume geometry over time, band at point
  sim/rng.ts                 # mulberry32
  sim/flight.ts              # flight duration, position at time
  sim/expand.ts              # scenario → Warhead[] (salvos expanded)
  sim/timeline.ts            # computeState()
  sim/casualtyEngine.ts      # computeCasualties() (pure, used by worker)
  data/population.ts         # PopTile types, tile key math, fetch tile provider
  data/basemap.ts            # load basemap + cities JSON
  workers/casualty.worker.ts # wraps computeCasualties
  scenarios/index.ts         # registry + filterScenarios(mode)
  scenarios/arsenals.ts      # public estimates (FAS 2025, rounded)
  scenarios/places.ts        # named coordinates (cities, bases, sub patrol areas)
  scenarios/*.ts             # 7 scenario files
  render/deck.ts             # Deck instance, view state, resize
  render/basemapLayers.ts    # land/borders/coast/urban/roads/labels/density
  render/simLayers.ts        # trajectories, warhead heads, flashes, rings, plumes
  render/camera.ts           # camera director (scenario camera events, user override)
  render/fx.ts               # flash overlay, shake, scanlines (DOM/CSS)
  player.ts                  # clock: play/pause/speed/seek
  ui/dom.ts                  # h() helper
  ui/app.ts                  # layout + wiring
  ui/topBar.ts timelineBar.ts scenarioPanel.ts statsPanel.ts eventLog.ts captions.ts detailPopup.ts splash.ts methodology.ts audio.ts
  styles/main.css
scripts/
  fetch-basemap.mjs build-basemap.mjs fetch-population.mjs build-population.mjs data.mjs
tests/                       # mirrors src/
  fixtures/                  # tiny synthetic tiles/geojson
```

---

### Task 1: Scaffold + geodesy

**Files:**
- Modify: `package.json` (exists with name/description/keywords/license — keep those)
- Create: `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.ts`, `src/sim/geo.ts`, `tests/sim/geo.test.ts`, `.gitignore` additions (`public/data/`, `data-raw/`)

**Interfaces:**
- Produces: `type LngLat = [number, number]`; `haversineKm(a, b): number`; `bearingDeg(a, b): number`; `destination(from: LngLat, bearingDeg: number, distKm: number): LngLat`; `greatCircle(a, b, segments: number): LngLat[]`; `unwrapPath(path: LngLat[]): LngLat[]`; `cellAreaKm2(latDeg: number, cellDeg: number): number`. Earth radius 6371.0088 km.

- [ ] **Step 1:** `npm i -D vite typescript vitest @types/node` and `npm i @deck.gl/core @deck.gl/layers @deck.gl/geo-layers`. Scripts: `dev`, `build` (`tsc --noEmit && vite build`), `test` (`vitest run`), `data` (`node scripts/data.mjs`). TS `strict: true`, `noUncheckedIndexedAccess: true`.
- [ ] **Step 2: Write failing tests** in `tests/sim/geo.test.ts`:
```ts
expect(haversineKm([2.3522,48.8566],[-0.1276,51.5072])).toBeCloseTo(343.5, 0); // Paris–London
expect(haversineKm([0,0],[180,0])).toBeCloseTo(Math.PI*6371.0088, 0);
const d = destination([19.04,47.5], 90, 100); expect(haversineKm([19.04,47.5], d)).toBeCloseTo(100, 3);
const gc = greatCircle([-122.4,37.8],[139.7,35.7],64); expect(gc).toHaveLength(65);
expect(gc[0]).toEqual([-122.4,37.8]);
// unwrapPath keeps consecutive longitudes within 180°
const u = unwrapPath(gc); for (let i=1;i<u.length;i++) expect(Math.abs(u[i]![0]-u[i-1]![0])).toBeLessThan(180);
expect(cellAreaKm2(0, 1/120)).toBeCloseTo(0.8586, 3);
expect(cellAreaKm2(60, 1/120)).toBeCloseTo(0.8586*0.5, 2);
```
- [ ] **Step 3:** Run `npm test` → FAIL (module missing).
- [ ] **Step 4:** Implement `src/sim/geo.ts` (slerp for `greatCircle`; `unwrapPath` adds ±360 so each step < 180°).
- [ ] **Step 5:** `npm test` → PASS; `npm run build` → succeeds.
- [ ] **Step 6:** Commit `feat: scaffold vite+ts project and geodesy utils`.

### Task 2: i18n core

**Files:** Create `src/i18n/index.ts`, `src/i18n/en.ts`, `src/i18n/de.ts`, `src/i18n/hu.ts`, `tests/i18n/i18n.test.ts`

**Interfaces:**
- Produces: `type Locale = 'en'|'de'|'hu'`; `type LocalizedText = Record<Locale,string>`; `type Dict` (= `typeof en`, nested string records); `t(key: string, params?: Record<string,string|number>): string` (dot keys, `{name}` interpolation, falls back to `en`, then to the key); `setLocale(l)`, `getLocale()`, `onLocaleChange(cb): () => void`; `loc(text: LocalizedText): string`; `fmtNumber(n, opts?)`, `fmtCompact(n)` (e.g. 34.1M / 34,1 Mio. / 34,1 M), `fmtDuration(sec)` → `T+HH:MM:SS`. Initial locale: `localStorage['aws.locale']` if valid, else `'en'`.

- [ ] **Step 1: Failing tests:**
```ts
// every key in en exists and is non-empty in de and hu (recursive walk)
expect(missingKeys(en, de)).toEqual([]); expect(missingKeys(en, hu)).toEqual([]);
expect(getLocale()).toBe('en'); // with empty localStorage
setLocale('hu'); expect(localStorage.getItem('aws.locale')).toBe('hu');
expect(t('stats.deaths')).toBe(hu.stats.deaths);
expect(t('no.such.key')).toBe('no.such.key');
expect(fmtDuration(2832)).toBe('T+00:47:12');
setLocale('de'); expect(fmtNumber(1234567)).toBe('1.234.567');
```
(Use `vitest` `environment: 'jsdom'` for this file; add `jsdom` dev dep.)
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement; seed dictionaries with the keys used by later UI tasks (`app.*`, `topbar.*`, `timeline.*`, `panel.*`, `filter.real`, `filter.mixed`, `stats.*`, `log.*`, `layers.*`, `quality.*`, `splash.*`, `methodology.*`, `carrier.*`, `burst.*`). Later tasks add keys to all three files together. **Step 4:** PASS. **Step 5:** Commit `feat: trilingual i18n core`.

### Task 3: Nuclear effects model

**Files:** Create `src/sim/params.ts`, `src/sim/effects.ts`, `tests/sim/effects.test.ts`

**Interfaces:**
- Produces: `type Burst = 'air'|'surface'`; `overpressurePsi(distKm, yieldKt, burst): number`; `thermalFluence(distKm, yieldKt, burst): number` (cal/cm²); `initialDoseRem(distKm, yieldKt): number`; `fireballRadiusKm(yieldKt, burst)`; `radiusForPsi(psi, yieldKt, burst)`; `radiusForFluence(q, yieldKt, burst)`; `radiusForDose(rem, yieldKt)`; `interface EffectRadii { fireball; psi20; psi5; psi1; thermal3rd; rad500 }` (km); `effectRadii(yieldKt, burst): EffectRadii`.

Model (put constants in `params.ts` with a source comment each):
- **Overpressure:** cube-root scaling. Scaled range `d1 = distKm / yieldKt^(1/3)`; log–log interpolate psi from the 1 kt reference table (Glasstone & Dolan 1977, Fig. 3.73/3.74 envelopes; builder may refine values but the tests must hold). Outside the table extrapolate with the end-segment slope.

| psi | air (optimum HOB) km @1 kt | surface km @1 kt |
|---|---|---|
| 200 | 0.10 | 0.09 |
| 100 | 0.14 | 0.11 |
| 50 | 0.18 | 0.14 |
| 20 | 0.29 | 0.21 |
| 10 | 0.46 | 0.29 |
| 5 | 0.67 | 0.43 |
| 2 | 1.2 | 0.74 |
| 1 | 2.0 | 1.2 |
| 0.5 | 3.4 | 2.0 |

- **Thermal:** `Q = f · Y · 7.9577 / D² · exp(-D / 18)` (cal/cm², D km, Y kt; `f` = 0.35 air, 0.18 surface; 18 km ≈ clear-day visibility). 3rd-degree threshold 8 cal/cm².
- **Initial radiation:** 500-rem range `r500(Y)` log–log from `[[1,0.7],[10,1.15],[100,1.6],[1000,2.3],[10000,3.0]]` (kt → km); `dose(r) = 500 · (r500/r)² · exp(-(r − r500)/0.33)`.
- **Fireball:** `0.0335·Y^0.4` km air, `0.0441·Y^0.4` surface.
- `radiusFor*` by bisection on monotone functions over [0.001, 500] km, tolerance 1e-6.

- [ ] **Step 1: Failing tests:**
```ts
expect(radiusForPsi(5, 1000, 'air')).toBeGreaterThan(6.0); expect(radiusForPsi(5, 1000, 'air')).toBeLessThan(7.5);
expect(radiusForPsi(5, 15, 'air')).toBeGreaterThan(1.5); expect(radiusForPsi(5, 15, 'air')).toBeLessThan(1.8);
expect(radiusForPsi(5, 100, 'surface')).toBeLessThan(radiusForPsi(5, 100, 'air'));
expect(radiusForPsi(5, 800, 'air') / radiusForPsi(5, 100, 'air')).toBeCloseTo(2, 6); // cube-root
expect(radiusForFluence(8, 1000, 'air')).toBeGreaterThan(10); expect(radiusForFluence(8, 1000, 'air')).toBeLessThan(13);
expect(radiusForFluence(8, 15, 'air')).toBeGreaterThan(1.8); expect(radiusForFluence(8, 15, 'air')).toBeLessThan(2.6);
expect(initialDoseRem(radiusForDose(500, 300), 300)).toBeCloseTo(500, 3);
for (const d of [0.5,1,2,4,8]) expect(overpressurePsi(d,100,'air')).toBeGreaterThan(overpressurePsi(d*1.1,100,'air'));
expect(Number.isFinite(overpressurePsi(0, 100, 'air'))).toBe(true); // d=0 clamps to table max, no Infinity/NaN
```
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. **Step 5:** Commit `feat: blast/thermal/radiation effects model`.

### Task 4: Casualty dose–response and cell-state update

**Files:** Create `src/sim/casualty.ts`, `tests/sim/casualty.test.ts`; Modify `src/sim/params.ts`

**Interfaces:**
- Consumes: Task 3 functions.
- Produces: `interface CellProb { death: number; injury: number }` (absolute fractions, `death + injury ≤ 1`); `promptProbabilities(distKm, yieldKt, burst): CellProb`; `interface CellState { u: number; i: number }` (uninjured/injured fractions of original pop; dead = 1−u−i); `applyProb(s: CellState, p: CellProb): CellState`; `isAffected(distKm, yieldKt, burst): boolean` (psi ≥ 1 or fluence ≥ 3).

Model (OTA 1979 bands made continuous: piecewise-linear in ln(x) between anchors, clamped at ends):
- blast death vs psi `[(2,0),(3.5,0.05),(8,0.5),(12,0.98),(20,1)]`; blast injury `[(1,0),(1.5,0.25),(3.5,0.45),(8,0.4),(12,0.02),(20,0)]`
- thermal (× exposure 0.25): death vs cal/cm² `[(5,0),(8,0.1),(12,0.5),(20,0.9),(40,1)]`; injury `[(3,0),(5,0.5),(8,0.8),(12,0.5),(20,0.1),(40,0)]`
- initial radiation: death vs rem `[(150,0),(300,0.1),(450,0.5),(700,0.95),(1000,1)]`; injury `[(50,0),(150,0.5),(300,0.8),(450,0.5),(700,0)]`
- Combine: `death = 1 − Π(1 − dₖ)`; conditional injury among survivors `iₖ' = min(1, iₖ/(1−dₖ))`, `injury = (1 − death)·(1 − Π(1 − iₖ'))`.
- `applyProb`: `u' = u·(1−death−injury)`, `i' = i·(1−death) + u·injury`.

- [ ] **Step 1: Failing tests:**
```ts
const p0 = promptProbabilities(0.1, 100, 'air'); expect(p0.death).toBeGreaterThan(0.97);
const far = promptProbabilities(50, 100, 'air'); expect(far.death).toBe(0); expect(far.injury).toBe(0);
const r5 = radiusForPsi(5,100,'air'); const p5 = promptProbabilities(r5,100,'air');
expect(p5.death).toBeGreaterThan(0.15); expect(p5.death).toBeLessThan(0.6);
// continuity: no step larger than 0.05 between d and d+10 m
for (let d=0.2; d<10; d+=0.01) expect(Math.abs(promptProbabilities(d,100,'air').death - promptProbabilities(d+0.01,100,'air').death)).toBeLessThan(0.05);
const s = applyProb(applyProb({u:1,i:0},{death:0.5,injury:0.3}),{death:0.5,injury:0.3});
expect(s.u + s.i).toBeLessThanOrEqual(1); expect(s.u).toBeCloseTo(0.04, 6); expect(s.i).toBeCloseTo(0.21, 6);
```
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. **Step 5:** Commit `feat: continuous casualty model`.

### Task 5: Fallout model

**Files:** Create `src/sim/fallout.ts`, `tests/sim/fallout.test.ts`; Modify `src/sim/params.ts`

**Interfaces:**
- Consumes: `geo.ts`.
- Produces: `type FalloutBand = 'lethal'|'severe'|'light'`; `windBearingDeg(latDeg: number, override?: number): number` (direction the plume travels: |lat|<30 → 270, 30–60 → 90, >60 → 270); `plumeLengthKm(band, yieldKt): number`; `bandAt(point: LngLat, gz: LngLat, yieldKt, bearingDeg): FalloutBand | null` (most severe band containing point); `arrivalHours(point, gz, bearingDeg): number` (downwind distance / 24 km/h, min 0); `plumePolygon(gz, yieldKt, bearingDeg, band, hoursSinceDet): LngLat[]` (ellipse truncated to `24·h` km downwind, 48 vertices).

Params: surface bursts only; wind 24 km/h; band reference lengths at 1 Mt: lethal 90, severe 160, light 300 km; length ∝ `(Y/1000)^0.45`; width = 0.12 × length; ellipse starts 0.05·L upwind of GZ. Casualties applied to survivors: lethal death 0.5 / injury 0.3; severe 0.05 / 0.3; light 0 / 0.05. Horizon 48 h.

- [ ] **Step 1: Failing tests:**
```ts
expect(windBearingDeg(47)).toBe(90); expect(windBearingDeg(10)).toBe(270); expect(windBearingDeg(-45)).toBe(90);
expect(plumeLengthKm('lethal', 1000)).toBeCloseTo(90, 6);
const gz:LngLat=[19,47]; const down = destination(gz, 90, 50); const up = destination(gz, 270, 50);
expect(bandAt(down, gz, 1000, 90)).toBe('lethal'); expect(bandAt(up, gz, 1000, 90)).toBeNull();
expect(bandAt(destination(gz, 90, 250), gz, 1000, 90)).toBe('light');
expect(arrivalHours(down, gz, 90)).toBeCloseTo(50/24, 2);
expect(plumePolygon(gz, 1000, 90, 'light', 0).length).toBeLessThanOrEqual(1); // nothing yet at h=0
```
- [ ] **Step 2:** FAIL. **Step 3:** Implement (rotate into local downwind/crosswind frame via bearing+distance). **Step 4:** PASS. **Step 5:** Commit `feat: fallout plume model`.

### Task 6: Scenario types, RNG, flight, expansion

**Files:** Create `src/sim/types.ts`, `src/sim/rng.ts`, `src/sim/flight.ts`, `src/sim/expand.ts`, `tests/sim/flight.test.ts`, `tests/sim/expand.test.ts`

**Interfaces:**
- Produces (in `types.ts`):
```ts
type Carrier = 'icbm'|'slbm'|'bomber'|'cruise'|'srbm'|'tactical';
interface Actor { id: string; name: LocalizedText; color: [number,number,number]; countries: string[] /* ISO_A3 */; warheads: number }
interface Target { at: LngLat; name?: LocalizedText; weight?: number }
type ScenarioEvent =
 | { kind:'launch'; t:number; actor:string; carrier:Carrier; from:LngLat; to:Target; yieldKt:number; burst:Burst }
 | { kind:'salvo'; t:number; actor:string; carrier:Carrier; from:LngLat[]; targets:Target[]; count:number; yieldKt:number|number[]; burst:Burst; spreadSec:number }
 | { kind:'defcon'; t:number; level:1|2|3|4|5 }
 | { kind:'caption'; t:number; durationSec:number; text:LocalizedText }
 | { kind:'log'; t:number; text:LocalizedText; severity:'info'|'warn'|'critical' }
 | { kind:'camera'; t:number; center:LngLat; zoom:number; durationSec:number };
interface Scenario { id:string; type:'real'|'fictional'; year:number; title:LocalizedText; summary:LocalizedText; startUtc:string; durationSec:number; seed:number; windOverrideDeg?:number; actors:Actor[]; events:ScenarioEvent[] }
interface Warhead { id:string; actor:string; carrier:Carrier; from:LngLat; to:LngLat; targetName?:LocalizedText; launchT:number; detT:number; yieldKt:number; burst:Burst; path:LngLat[] /* unwrapped great circle, 64 segs */ }
interface ExpandedScenario { scenario:Scenario; warheads:Warhead[] /* sorted by detT, then id */; meta: ScenarioEvent[] /* non-launch events sorted by t */ }
```
- `mulberry32(seed): () => number`; `flightDurationSec(carrier, distKm)`; `positionAt(w: Warhead, t): { pos: LngLat; progress: number } | null` (null before launch/after det); `expandScenario(s: Scenario): ExpandedScenario`.

Flight durations (s): icbm `600 + 0.12·d`, slbm `300 + 0.10·d`, bomber `4.0·d`, cruise `4.5·d`, srbm/tactical `60 + 0.4·d`. Salvo expansion: `count` warheads; i-th launch at `t + spreadSec·i/count`; target chosen by weight with the seeded RNG, from-site round-robin; `yieldKt` array picked round-robin. IDs `${eventIndex}-${i}`.

- [ ] **Step 1: Failing tests:**
```ts
expect(flightDurationSec('icbm', 10000)).toBe(1800);
const s = makeScenario({ events:[{kind:'salvo',t:0,actor:'a',carrier:'icbm',from:[[0,0]],targets:[{at:[10,10]},{at:[20,20],weight:3}],count:100,yieldKt:[100,300],burst:'air',spreadSec:60}] });
const e1 = expandScenario(s), e2 = expandScenario(s);
expect(e1.warheads).toHaveLength(100); expect(e1.warheads).toEqual(e2.warheads); // deterministic
expect(e1.warheads.filter(w=>w.to[0]===20).length).toBeGreaterThan(60);
for (let i=1;i<100;i++) expect(e1.warheads[i]!.detT).toBeGreaterThanOrEqual(e1.warheads[i-1]!.detT);
const w = e1.warheads[0]!; expect(positionAt(w, w.launchT - 1)).toBeNull(); expect(positionAt(w, (w.launchT+w.detT)/2)!.progress).toBeCloseTo(0.5, 6);
```
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. **Step 5:** Commit `feat: scenario model, flight and salvo expansion`.

### Task 7: Timeline state

**Files:** Create `src/sim/timeline.ts`, `tests/sim/timeline.test.ts`

**Interfaces:**
- Consumes: Task 6 types; `CasualtyResult` (defined here in `types.ts`, filled by Task 10):
```ts
interface DetonationImpact { warheadId:string; deaths:number; injured:number; affected:number; falloutDeathsByHour:Float32Array; falloutInjuredByHour:Float32Array /* cumulative, length 49 */ }
interface CasualtyResult { impacts: DetonationImpact[] /* same order as warheads */ }
interface Stats { detonations:number; megatons:number; deaths:number; injured:number; affected:number }
interface SimState { t:number; defcon:1|2|3|4|5; inFlight:{w:Warhead;pos:LngLat;progress:number}[]; detonated:Warhead[]; recent:{w:Warhead;age:number}[] /* age < 60 s */; captions:LocalizedText[]; log:{t:number;text:LocalizedText;severity:string}[]; stats:Stats; arsenalLeft:Record<string,number> }
```
- Produces: `computeState(x: ExpandedScenario, c: CasualtyResult | null, t: number): SimState`. Prompt numbers via prefix sums + binary search on `detT`; fallout via `falloutByHour[min(48, (t−detT)/3600)]` linearly interpolated; injured = prompt injured + fallout injured − nothing (keep simple, documented). Auto log entries for each detonation (`log.detonation` key with target name + yield) merged with scenario `log` events. Defcon default 5. With `c === null`, casualty stats are 0 (still loading).

- [ ] **Step 1: Failing tests:**
```ts
// seek equals playthrough
const x = expandScenario(fixtureScenario); const c = fakeCasualties(x);
let last!: SimState; let tEnd = 0; for (let t=0; t<=x.scenario.durationSec; t+=7) { last = computeState(x,c,t); tEnd = t; }
expect(computeState(x,c,tEnd)).toEqual(last); // fresh seek == state reached by playing
expect(computeState(x,c,1234).stats).toEqual((()=>{ computeState(x,c,9999); return computeState(x,c,1234).stats; })());
expect(computeState(x,c,-1).stats.detonations).toBe(0);
const end = computeState(x,c,1e9); expect(end.stats.detonations).toBe(x.warheads.length);
expect(end.stats.megatons).toBeCloseTo(x.warheads.reduce((s,w)=>s+w.yieldKt,0)/1000, 6);
expect(end.arsenalLeft['a']).toBe(actorA.warheads - x.warheads.filter(w=>w.actor==='a').length);
```
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. **Step 5:** Commit `feat: deterministic timeline state`.

### Task 8: Basemap data pipeline + loader

**Files:** Create `scripts/fetch-basemap.mjs`, `scripts/build-basemap.mjs`, `scripts/data.mjs`, `src/data/basemap.ts`, `tests/data/basemap.test.ts`, `tests/fixtures/cities.json`

**Interfaces:**
- Produces files in `public/data/basemap/`: `land-50m.json`, `land-10m.json`, `countries-50m.json`, `countries-10m.json` (properties: `iso` = ISO_A3 (fallback ADM0_A3), `name_en/de/hu`), `coast-10m.json`, `lakes-10m.json`, `rivers-10m.json`, `urban-10m.json`, `roads-10m.json` (only `scalerank ≤ 6`), `cities.json` (`[{n:{en,de,hu}, lng, lat, pop, rank}]` from populated places, `pop = POP_MAX`).
- `loadBasemap(): Promise<Basemap>`; `loadCities(): Promise<City[]>`; `citiesForZoom(cities, zoom): City[]` (rank cutoff: zoom<3 → pop ≥ 5M, <5 → ≥ 1M, <7 → ≥ 200k, else all).

Source: `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_{10m|50m}_{layer}.geojson` into `data-raw/` (skip if present). Simplify 10m layers with `mapshaper` (`-simplify 40% keep-shapes -o precision=0.0001`). Target total < 25 MB.

- [ ] **Step 1:** Failing test for `citiesForZoom` on the fixture (e.g. zoom 2 returns only ≥ 5M entries, zoom 8 returns all) and for `name` fallback `n.de` missing → `n.en`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement scripts + loader. **Step 4:** `npm test` PASS; run `npm run data -- --only=basemap`, check `du -sh public/data/basemap` < 25 MB and that `countries-10m.json` has features with `name_hu`. **Step 5:** Commit `feat: natural earth basemap pipeline`.

### Task 9: Population tile pipeline + provider

**Files:** Create `scripts/fetch-population.mjs`, `scripts/build-population.mjs`, `src/data/population.ts`, `tests/data/population.test.ts`

**Interfaces:**
- Produces: `public/data/pop/index.json` (`{ cellDeg: 1/120, tileDeg: 5, tiles: string[], total: number, source: string }`), `public/data/pop/{latIdx}_{lonIdx}.bin.gz` (Uint32 LE, 600×600, row 0 = northern edge), `public/data/pop/density.png` (7200×3600, log-scaled alpha, cyan).
- `interface PopTile { latIdx:number; lonIdx:number; data: Uint32Array }`; `tileKeyFor(lng, lat): string` (`latIdx = floor((lat+90)/5)`, `lonIdx = floor((lng+180)/5)`, clamped); `cellIndex(tile, lng, lat): number`; `cellCenter(tile, idx): LngLat`; `interface PopTileProvider { has(key):boolean; get(key): Promise<PopTile|null> }`; `fetchTileProvider(baseUrl): Promise<PopTileProvider>` (reads index.json, decompresses with `DecompressionStream('gzip')`, caches); `memoryTileProvider(tiles: PopTile[]): PopTileProvider` (tests); `tilesInRadius(center, radiusKm): string[]` (wraps longitudes, clamps poles).

Source: GHSL `GHS_POP_E2025_GLOBE_R2023A_4326_30ss_V1_0.zip` from `https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_POP_GLOBE_R2023A/GHS_POP_E2025_GLOBE_R2023A_4326_30ss/V1-0/` (verify on ghsl.jrc.ec.europa.eu if moved; prefer the latest epoch ≤ 2030 available). Read windows with `geotiff` (`readRasters({window})`), round to integers, nodata → 0, skip all-zero tiles. Print total population (expect ≈ 8.0–8.3 billion).

- [ ] **Step 1: Failing tests:**
```ts
expect(tileKeyFor(19.04, 47.5)).toBe('27_39');
expect(tileKeyFor(180, 90)).toBe('35_71'); // clamped
const t = tileWithOne(27,39, 19.04, 47.5, 1000); const idx = cellIndex(t, 19.04, 47.5);
expect(t.data[idx]).toBe(1000); expect(haversineKm(cellCenter(t, idx), [19.04,47.5])).toBeLessThan(0.7);
expect(tilesInRadius([179.9, 0], 30)).toEqual(expect.arrayContaining(['18_71','18_0']));
```
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS; run `npm run data -- --only=population`; confirm printed total within range and `du -sh public/data/pop` (record size in README). **Step 5:** Commit `feat: GHSL population tiles`.

### Task 10: Casualty engine + worker

**Files:** Create `src/sim/casualtyEngine.ts`, `src/workers/casualty.worker.ts`, `tests/sim/casualtyEngine.test.ts`

**Interfaces:**
- Consumes: Tasks 3–6, 9.
- Produces: `computeCasualties(x: ExpandedScenario, provider: PopTileProvider, onProgress?: (f:number)=>void): Promise<CasualtyResult>`; worker protocol: `postMessage({ type:'run', scenarioId })` → `{type:'progress', f}` … `{type:'done', result}` (Float32Arrays transferred). `runCasualtiesInWorker(scenarioId): { promise: Promise<CasualtyResult>; onProgress(cb) }` exported from `src/workers/casualtyClient.ts`.

Algorithm: per-cell `CellState` in a `Map<tileKey, Float32Array×2>` created lazily (u=1,i=0). For each warhead in `detT` order: affect radius = max(psi1, fluence 1 cal/cm²) radius; for every cell of `tilesInRadius` whose center is within it: `p = promptProbabilities(haversine)`, `before = pop·(1−u−i)`, apply, add delta deaths/injured; mark affected bitset (count first-time only). Then fallout pass for surface bursts in `detT` order: for cells in the light-band bounding box with `bandAt ≠ null`, apply band probabilities to current state and add deltas into `byHour[ceil(arrivalHours)]..48` (cumulative). Distances with `haversineKm`; population per cell is the GHSL count (cell area already embedded); `cellAreaKm2` used for density layer + detail popup density.

- [ ] **Step 1: Failing tests** (memory provider with synthetic tiles):
```ts
// ocean detonation yields zero and no NaN
const r0 = await computeCasualties(xAt([-30, 0]), memoryTileProvider([]));
expect(r0.impacts[0]!.deaths).toBe(0); expect(Number.isNaN(r0.impacts[0]!.injured)).toBe(false);
// deaths never exceed population under 50 overlapping bursts
const city = uniformCityTile(19.04, 47.5, 10_000 /*per cell*/, 20 /*km radius*/);
const r = await computeCasualties(xManyAt([19.04,47.5], 50, 1000, 'surface'), memoryTileProvider([city.tile]));
const sum = r.impacts.reduce((s,i)=>s+i.deaths+i.falloutDeathsByHour[48]!,0);
expect(sum).toBeLessThanOrEqual(city.population + 1e-6);
// Hiroshima sanity: 15 kt air over ~10,000/km² uniform city
const h = await computeCasualties(xAt([132.45,34.39],15,'air'), memoryTileProvider([uniformCityTile(132.45,34.39, 10_000*cellAreaKm2(34.39,1/120), 10).tile]));
expect(h.impacts[0]!.deaths).toBeGreaterThan(40_000); expect(h.impacts[0]!.deaths).toBeLessThan(150_000);
// fallout arrives over time
const f = await computeCasualties(xAt([19.04,47.5],1000,'surface'), memoryTileProvider(denseStrip(19.04,47.5)));
expect(f.impacts[0]!.falloutDeathsByHour[1]!).toBeLessThan(f.impacts[0]!.falloutDeathsByHour[10]!);
```
- [ ] **Step 2:** FAIL. **Step 3:** Implement engine + worker + client (Vite `new Worker(new URL(...), {type:'module'})`). **Step 4:** PASS. **Step 5:** Commit `feat: cell-exact casualty engine in web worker`.

### Task 11: Player clock

**Files:** Create `src/player.ts`, `tests/player.test.ts`

**Interfaces:**
- Produces: `class Player { constructor(durationSec:number); t:number; speed:1|10|60|600; playing:boolean; play(); pause(); toggle(); setSpeed(s); seek(t); step(realDtSec:number); on(cb:(t:number)=>void): ()=>void }` — `step` advances `t += dt·speed` when playing, clamps to `[0,duration]`, auto-pauses at end; the app calls `step` from `requestAnimationFrame`.

- [ ] **Step 1:** Failing tests: play+step(1) at speed 60 → t=60; seek(−5) → 0; seek beyond → duration and paused after step; listeners called on seek. **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. **Step 5:** Commit `feat: playback clock`.

### Task 12: Map renderer + basemap styling

**Files:** Create `src/render/deck.ts`, `src/render/basemapLayers.ts`, `src/styles/main.css` (base vars), Modify `src/main.ts`, `index.html`

**Interfaces:**
- Consumes: Task 8 loaders, Task 9 `density.png`.
- Produces: `createDeck(container: HTMLElement): DeckHandle` with `setLayers(layers: Layer[])`, `getViewState()`, `flyTo({center, zoom, durationSec})`, `onUserInteract(cb)`, `onClick(cb: (info)=>void)`; `buildBasemapLayers(b: Basemap, cities: City[], opts: { zoom:number; locale:Locale; showLabels:boolean; showDensity:boolean; bloc?: Record<string,[number,number,number]> }): Layer[]`.

Look (spec §8.6): ocean `#04070d` (canvas bg), land `#0a121d` with 50m below zoom 4 and 10m above, borders cyan `rgba(64,200,255,0.35)` 0.6 px, coast `rgba(90,220,255,0.55)`, lakes ocean colour, rivers `rgba(64,160,255,0.15)` (zoom ≥ 4), urban `rgba(120,200,255,0.10)` (zoom ≥ 5), roads `rgba(120,200,255,0.12)` (zoom ≥ 6), city dots + `TextLayer` labels in `IBM Plex Mono`-like monospace bundled via `@fontsource` (no network), localized `n[locale]`. Optional bloc tint of countries (fictional scenarios) at 18 % alpha. `MapView({repeat:true})`, initial `{longitude: 15, latitude: 30, zoom: 1.6}`, maxZoom 9.

- [ ] **Step 1:** `npm run dev`; open in browser (claude-in-chrome); verify: whole world visible, zoom to Budapest at zoom 8 shows urban area, roads, Hungarian label when locale `hu`; no network request outside localhost (check network panel).
- [ ] **Step 2:** Measure fps with the deck `onAfterRender` counter at zoom 2 and 8 (≥ 55 fps).
- [ ] **Step 3:** Screenshot to `docs/screens/basemap.png`. Commit `feat: dark command-center basemap`.

### Task 13: Simulation layers, camera, FX

**Files:** Create `src/render/simLayers.ts`, `src/render/camera.ts`, `src/render/fx.ts`, `tests/render/simLayers.test.ts`

**Interfaces:**
- Consumes: `SimState`, `effectRadii`, `plumePolygon`, `windBearingDeg`, `DeckHandle`.
- Produces: `buildSimLayers(s: SimState, opts: { quality:'high'|'normal'; show:{ trajectories:boolean; rings:boolean; fallout:boolean }; actorColors: Record<string,[number,number,number]>; windOverrideDeg?: number }): Layer[]`; `class CameraDirector { constructor(deck: DeckHandle, meta: ScenarioEvent[]); update(t:number): void; userTookOver: boolean; resume(): void }`; `fx.flash(intensity:number)`, `fx.shake(intensity:number)`, `fx.setScanlines(on:boolean)`.

Layers: `TripsLayer` per in-flight warhead (path = `w.path`, timestamps linear launch→det, trail length 25 % of flight, actor colour, additive blending `blendFunc: [SRC_ALPHA, ONE]`); head glow `ScatterplotLayer`; detonation flash: `ScatterplotLayer` for `recent` with radius grow `fireball → psi1` over 20 s and alpha fade; rings (`ScatterplotLayer` stroked, meters) psi20 white-orange, psi5 orange, thermal3rd red, psi1 dim red — persistent at low alpha after flash; fallout `PolygonLayer` for surface bursts using `plumePolygon(…, hours since det)` per band (yellow-green, low alpha). Stable layer ids, `updateTriggers` keyed on `t` buckets. FX: on each new detonation batch call `fx.flash(min(1, Σyield/5000))`; shake only in `high`.
Locale change: UI listens to `onLocaleChange` and re-renders without calling `player.seek`.

- [ ] **Step 1: Failing tests:** `buildSimLayers` returns layers with ids `['trajectories','heads','flashes','rings','fallout']` when all shown; omits `fallout` when hidden; `rings` data length equals `detonated.length`; plume polygons use unwrapped coordinates (antimeridian GZ at lng 179.5 → all vertex longitude deltas < 180); `locale change re-renders without seeking` (mock player: switching locale leaves `player.t` unchanged and calls render once).
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS. **Step 5:** Commit `feat: animated simulation layers, camera director, fx`.

### Task 14: UI shell — layout, top bar, timeline

**Files:** Create `src/ui/dom.ts`, `src/ui/app.ts`, `src/ui/topBar.ts`, `src/ui/timelineBar.ts`; Modify `src/styles/main.css`, `src/main.ts`, i18n files

**Interfaces:**
- Consumes: `Player`, `computeState`, `createDeck`, `buildBasemapLayers`, `buildSimLayers`, `CameraDirector`, i18n.
- Produces: `startApp(root: HTMLElement): AppHandle` with `loadScenario(id: string): Promise<void>`; `topBar.update(s: SimState, scenario: Scenario)`; `timelineBar` (play/pause, ◀◀ restart, speed buttons 1×/10×/60×/600×, scrubber with event-density ticks from warhead `detT` histogram, keyboard: Space toggle, ←/→ ±1 min sim, Shift ±10 min).

Layout per spec §8.5 ASCII (CSS grid: 64 px top bar, 300 px left, 320 px right, 96 px bottom). Top bar: scenario title (loc), UTC clock (`startUtc + t`), `T+HH:MM:SS`, DEFCON badge (5 grey → 1 pulsing red), language switch `EN | DE | HU`, quality toggle, audio toggle. Loading overlay with casualty-worker progress (`app.computing` key).

- [ ] **Step 1:** Run app; verify scrub/keyboard/speed in browser; DEFCON colours; locale switch changes all visible strings and number formats while playing (time continues).
- [ ] **Step 2:** `npm test` PASS (i18n completeness catches new keys). Commit `feat: command-center shell, top bar, timeline`.

### Task 15: Side panels, captions, event log, detail popup

**Files:** Create `src/ui/scenarioPanel.ts`, `src/ui/statsPanel.ts`, `src/ui/eventLog.ts`, `src/ui/captions.ts`, `src/ui/detailPopup.ts`, `src/scenarios/index.ts` (registry stub), `tests/scenarios/registry.test.ts`; Modify i18n files

**Interfaces:**
- Produces: `filterScenarios(all: Scenario[], mode: 'real'|'mixed'): Scenario[]` (`real` → only `type==='real'`; `mixed` → all, real first then fictional, each by year); persisted in `localStorage['aws.filter']`, default `mixed`. `SCENARIOS: Scenario[]`. Stats panel animates numbers (ease 300 ms) using `fmtCompact`; arsenal bars per actor from `arsenalLeft`; layer toggles (trajectories, rings, fallout, labels, density). Event log: newest on top, max 200 rendered, severity colours. Captions: bottom-centre, fade 400 ms. Detail popup on detonation click: target name, actor, yield, burst, `effectRadii`, impact deaths/injured/affected, local density (people/km²).

- [ ] **Step 1: Failing test:** `filterScenarios` real/mixed ordering and that switching filter while a fictional scenario is loaded keeps it loaded but hides it from the list (pure function `visibleList(all, mode, loadedId)` returns list + `loadedHidden: boolean`).
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** PASS; browser check with fixture scenario. **Step 5:** Commit `feat: scenario panel with real/mixed filter, stats, log, captions, popup`.

### Task 16: Splash, methodology, audio

**Files:** Create `src/ui/splash.ts`, `src/ui/methodology.ts`, `src/ui/audio.ts`; Modify i18n files

- Splash: title, one-paragraph disclaimer (fictional scenarios, model estimates, not predictions; sources), language picker, "Enter" button; shown on first visit (`aws.seenSplash`), reopenable from top bar.
- Methodology panel: effects formulas & sources (Glasstone & Dolan 1977; OTA 1979 *The Effects of Nuclear War*; GHSL GHS-POP 2023A, CC BY 4.0 with required attribution; Natural Earth; FAS Status of World Nuclear Forces 2025), the approximations (fallout bands, exposure 0.25, wind regimes), and what is *not* modelled (fires/firestorms, infrastructure collapse, nuclear winter casualties — summarized textually only).
- Audio: WebAudio-synthesized ambient hum, alert tone on DEFCON change, low thump per detonation batch (throttled ≤ 4/s). Muted by default; toggle persisted `aws.audio`.

- [ ] **Step 1:** Browser check all three languages; `npm test` (i18n completeness). **Step 2:** Commit `feat: splash, methodology, audio`.

### Task 17: First scenario (India–Pakistan) + visual checkpoint

**Files:** Create `src/scenarios/arsenals.ts`, `src/scenarios/places.ts`, `src/scenarios/india-pakistan.ts`, `tests/scenarios/scenarios.test.ts`

Arsenals (FAS 2025, rounded, total inventory used as `warheads`): USA 3700, Russia 4300, China 600, France 290, UK 225, India 180, Pakistan 170, Israel 90, North Korea 50.

India–Pakistan (2027, `real`): trigger: mass-casualty attack in Kashmir → Indian strikes → Pakistani tactical nukes (5–12 kt, srbm) on Indian armoured columns in Punjab/Rajasthan → Indian retaliation on Pakistani bases and cities → mutual city strikes. ~250 warheads total (India ~120, Pakistan ~130), yields 12–100 kt (some 200 kt for India), mostly air bursts, a share of surface bursts on hardened sites. Duration ≈ 48 h; main exchange in hours 30–40. Captions/logs in en/de/hu.

- [ ] **Step 1: Failing generic scenario tests** (run for every file in `SCENARIOS`): all `LocalizedText` fields have non-empty en/de/hu; every event's `actor` exists; total expanded warheads per actor ≤ `actor.warheads`; all events `t ∈ [0, durationSec]`; all coordinates valid (|lat| ≤ 90); `expandScenario` deterministic; at least one caption in first 60 s; at least one `defcon` event.
- [ ] **Step 2:** FAIL. **Step 3:** Write the scenario. **Step 4:** PASS.
- [ ] **Step 5: Visual checkpoint — STOP:** run full playback at 600×, record a GIF (claude-in-chrome `gif_creator`, `india_pakistan_playback.gif`) and 3 screenshots (overview, zoom on Lahore detonations with rings, final stats). Show the user and **wait for feedback** before Task 18. Apply requested visual changes first.
- [ ] **Step 6:** Commit `feat: india-pakistan scenario`.

### Task 18: Remaining real scenarios

**Files:** Create `src/scenarios/nato-russia.ts`, `false-alarm.ts`, `taiwan-strait.ts`, `global-exchange.ts`; Modify `src/scenarios/index.ts`, `places.ts`

Content outlines (exact targets/timing are the builder's call, plausible and based on public knowledge, not "war plans"):
- **NATO–Russia (2028, real):** Baltic incident → conventional war → Russian demonstration shot (Kaliningrad, srbm 10 kt) → NATO tactical response → theatre exchange in Europe (~300 tactical) → strategic counterforce (silos, bases, SSBN ports ~1500) → countervalue (~600). Duration ≈ 6 h. Camera: Europe → North Atlantic → global.
- **False alarm (2026, real):** early-warning sensor fault reports 5 inbound ICBMs; launch-under-attack decision in minutes; Russia launches ~400; US detects and retaliates ~900; limited follow-up. Duration ≈ 2 h. Emphasis on the decision-time captions.
- **Taiwan Strait (2030, real):** blockade → carrier group attacked → Chinese strike on Guam (2 × 200 kt) → US strikes PLA bases (Fujian/Zhejiang) → Chinese ICBMs on US West Coast bases → escalation to cities. ~700 warheads. Duration ≈ 8 h. Many antimeridian crossings.
- **Global exchange (2029, real):** all nine states, ~4000 warheads across ~3 h; regional exchanges (Israel/Iran region uses Israel only; North Korea → South Korea/Japan/Guam/US West Coast). Final caption summarizes soot estimate (~150 Tg, nuclear-winter range per Robock/Toon studies) textually.

- [ ] **Step 1:** Generic scenario tests (Task 17) now cover these → write each → `npm test` PASS.
- [ ] **Step 2:** Performance check on Global exchange at peak (max concurrent in-flight + rings): ≥ 55 fps on Normal; casualty precompute < 20 s with progress shown. If not, reduce per-frame allocations (reuse arrays) before reducing visuals.
- [ ] **Step 3:** Commit `feat: real-world scenarios`.

### Task 19: Fictional bloc scenarios

**Files:** Create `src/scenarios/north-pact-2040.ts`, `src/scenarios/fractured-world-2047.ts`; Modify `src/scenarios/index.ts`

- **North Pact vs Eurasian Union (2040, fictional):** North Pact = USA, CAN, GBR, FRA, DEU, POL, NOR, SWE, FIN, ITA, ESP, JPN, KOR, AUS (+ rest of EU); Eurasian Union = RUS, CHN, BLR, KAZ, IRN, PRK and Central Asian states. Fictional arsenals ~3000 each; bloc tint on map; arctic opening phase (submarines under ice), then global exchange. Duration ≈ 5 h.
- **Fractured world (2047, fictional):** six blocs incl. new fictional nuclear states (e.g. Iran, Saudi Arabia, Türkiye, Brazil, Japan, South Korea); cascading regional exchanges, chaotic, attribution confusion as a caption theme. Duration ≈ 10 h.
- Actors use `countries` for bloc tint via `buildBasemapLayers({bloc})`.

- [ ] **Step 1:** Generic tests PASS; browser check: these appear only under "Mixed"; bloc tinting visible. **Step 2:** Commit `feat: fictional bloc scenarios`.

### Task 20: Docs, polish, final verification

**Files:** Modify `README.md`, `README.de.md`, `README.hu.md`, `CLAUDE.md`

- [ ] **Step 1:** `npm test` all PASS; `npm run build` OK; `npx vite preview` smoke test each scenario in each language.
- [ ] **Step 2:** README ×3: screenshots, `npm run data` instructions with data size, attribution (GHSL CC BY 4.0, Natural Earth), methodology summary, roadmap.
- [ ] **Step 3:** Commit `docs: final readme and screenshots`.

---

## Future phases (separate plans, not executed here)

- **Mode B – interactive command mode:** target selection on map, user launches, rule-based adversary that emits `ScenarioEvent`s into the same timeline; casualty engine recomputes incrementally per new detonation.
- **3D globe view:** deck.gl `GlobeView` first (reuses basemap/sim layers; trajectories get altitude arcs), toggle flat/globe; if visually insufficient, a Three.js renderer consuming the same `SimState` (night lights, atmosphere, bloom).
- Scenario editor and shareable links (`?s=<id>&t=<sec>&lang=<l>`).
