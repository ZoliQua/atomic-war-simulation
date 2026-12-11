# Mode B "Decision" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an interactive "Decision" mode where the viewer leads one side through a crisis, decides at timed decision points (picking military targets from a restricted list), a rule-based adversary responds, and a review compares their path with a milder one — on the existing engine.

**Architecture:** A pure, deterministic game core in `src/decision/` turns *crisis + side + list of decisions* into an ordinary `Scenario` plus the next pending decision point (`playGame`). The app feeds that `Scenario` through the existing `expandScenario → casualties → computeState → layers` pipeline; each decision appends to the list and re-runs `playGame`. Casualties come from a persistent worker session (tile cache, cancellable, plus a fast single-warhead estimate for the target preview).

**Tech Stack:** Vite + TypeScript strict, Vitest, deck.gl 9, vanilla DOM UI, Web Worker (as in Mode A).

**Spec:** `docs/superpowers/specs/2026-12-10-mode-b-decision-design.md` (Hungarian; source of truth). Mode A spec and CLAUDE.md still bind.

## Global Constraints

- Trilingual always: every user-visible string via `t()` / `loc()` with EN, DE, HU in the same change; the i18n completeness test passes; default locale EN.
- Every warhead is rendered and counted; map and counters agree.
- No runtime network requests beyond the app's own origin.
- 60 fps budget unchanged; no per-frame allocations in render paths.
- Counters refreshed ≤ ~3 s after a decision (worst case: full strike), with a visible indicator; target-preview estimate ≤ ~0.5 s.
- No score, no win/lose wording, no achievements, no triumphant sound or caption. The review uses neutral sentences only.
- The viewer never selects cities. Limited/extended strikes only hit sites from the crisis's allowed military list. The viewer's **full strike follows the matching Mode A scenario plan and does hit cities**; the confirmation dialog states how many cities it hits and the estimated deaths ("This strike also hits 38 cities. Estimate: about 41 million deaths.").
- Determinism: the same crisis + side + decisions always yield the same scenario. Wall-clock time (countdown, tab visibility) never enters the sim or the seed. A timed-out decision is stored as an ordinary `hold` decision.
- Mode A must not regress: all existing tests and the India–Pakistan regression pin stay green unchanged.
- TDD for `src/decision`, `src/sim`, `src/workers` logic; UI verified in the browser (screenshots/GIF) in all three languages before claiming done.
- Commits authored solely by the repo owner; never add Co-Authored-By, "Generated with…", or any mention of Claude/Anthropic/AI.

## Review Focus

1. Countdown expires while a target picker is half-filled → the decision is `hold`, the half-filled picks are discarded, nothing launches (Task 11 test).
2. A side runs out of warheads → later strikes are truncated to what is left; a level with zero launchable warheads is not offered (Task 4 test).
3. A decision is made while the previous casualty computation is still running → the old run is superseded, never applied over the newer result (Task 8 test).
4. Switching mode, crisis or side mid-game (or locale) → no stale countdown or dialog keeps firing; locale change relabels the open dialog in place (Task 13 test).
5. The milder comparison path escalates anyway → the review says so neutrally instead of implying the viewer's path was worse (Task 5 test).

---

## File Structure

```
src/decision/
  types.ts        Level, Doctrine, Weapon, CrisisSite, CrisisSide, Crisis, Decision, DecisionPoint, GameRun, EndReason
  ladder.ts       LEVELS, availableLevels(ctx)
  adversary.ts    adversaryLevel(doctrine, obs, rnd)
  strikes.ts      fullStrikePlan(), cityCount(), weaponsInRange(), buildStrike()
  game.ts         playGame(crisis, sideId, decisions), decisionSeed()
  autoplay.ts     mildestPath(crisis, sideId)
  crises/
    false-alarm.ts, india-pakistan.ts, taiwan-strait.ts, nato-russia.ts
    index.ts      CRISES, getCrisis()
src/workers/
  casualtySession.ts     createCasualtySession()
  protocol.ts            (extend: request ids, estimate)
  casualty.worker.ts     (persistent: tile cache, compute + estimate)
src/ui/
  modeSwitch.ts          AppMode, loadMode/saveMode
  countdown.ts           createCountdown() (pure timer logic)
  decision/
    crisisPanel.ts       crisis + side picker (left panel in Decision mode)
    decisionDialog.ts    decision point dialog with countdown and options
    targetPicker.ts      site markers, weapon/burst picker, preview, confirm
    reviewPanel.ts       end-of-game review
    controller.ts        game loop glue between playGame, app pipeline and UI
src/render/decisionLayers.ts   allowed-site markers + preview rings
```

---

### Task 1: Decision types and escalation ladder

**Files:**
- Create: `src/decision/types.ts`, `src/decision/ladder.ts`
- Test: `tests/decision/ladder.test.ts`

**Interfaces:**
- Produces:
  - `type Level = 0 | 1 | 2 | 3 | 4 | 5` — 0 `hold`, 1 `alert`, 2 `demo`, 3 `limited`, 4 `extended`, 5 `full`.
  - `const LEVELS: readonly { level: Level; key: 'hold'|'alert'|'demo'|'limited'|'extended'|'full' }[]`
  - `interface LadderContext { defcon: 1|2|3|4|5; struck: boolean; warheadsLeft: number; extendedTargets: number }`
  - `availableLevels(ctx: LadderContext): Level[]` (ascending)
  - Types for later tasks (all in `types.ts`):
    - `interface Doctrine { nuclearThreshold: Level; proportionality: 0 | 1; launchOnWarning: number; deescalation: number; initiative: number; reactionSec: number }`
    - `interface Weapon { id: string; kind: 'missile' | 'bomber' | 'slbm' | 'cruise'; maxRangeKm: number; yields: number[]; from: LngLat[] }`
    - `interface CrisisSite { id: string; place: Place; burst: Burst }`
    - `interface CrisisSide { actor: Actor; targets: CrisisSite[]; weapons: Weapon[]; demoSite: LngLat; doctrine: Doctrine; fullStrike: ScenarioEvent[] }`
    - `interface Crisis { id: string; scenarioId: string; seed: number; startUtc: string; maxDurationSec: number; quietSec: number; firstDecisionT: number; title: LocalizedText; summary: LocalizedText; firstPrompt: (sideId: string) => LocalizedText; opening: (sideId: string) => ScenarioEvent[]; sides: [CrisisSide, CrisisSide] }`
    - `interface StrikePick { siteId: string; weaponId: string; yieldKt: number; burst: Burst }`
    - `interface Decision { level: Level; picks?: StrikePick[] }` (picks only for level 3, length 1–3)
    - `interface DecisionPoint { index: number; t: number; timeSec: number; prompt: LocalizedText; levels: Level[]; incoming: number }`
    - `type EndReason = 'ceasefire' | 'exchange' | 'rounds' | 'time'`
    - `interface GameRun { scenario: Scenario; points: DecisionPoint[]; pending: DecisionPoint | null; ended: EndReason | null; adversaryLevels: Level[]; arsenalLeft: Record<string, number> }`

- [ ] **Step 1: Write the failing tests** — `availableLevels`:
  - `{defcon:5, struck:false, warheadsLeft:100, extendedTargets:10}` → `[0, 1]`
  - `defcon:3` → `[0, 1, 2, 3]`
  - `defcon:2` → `[0, 1, 2, 3, 4, 5]`
  - `defcon:1` → `[0, 2, 3, 4, 5]` (no `alert` at DEFCON 1)
  - `struck:true, defcon:5` → `[0, 2, 3, 4, 5]` (being struck unlocks every strike level, and the game sets DEFCON 1)
  - `warheadsLeft:0` → `[0]` plus `1` when `defcon > 1`
  - `extendedTargets:0` → no `4`
- [ ] **Step 2: Run** `npx vitest run tests/decision/ladder.test.ts` — expect FAIL (module missing).
- [ ] **Step 3: Implement** `types.ts` and `ladder.ts`. Rules: `hold` always; `alert` iff `defcon > 1`; `demo` and `limited` iff (`defcon ≤ 3` or `struck`) and `warheadsLeft ≥ 1`; `extended` and `full` iff (`defcon ≤ 2` or `struck`) and `warheadsLeft ≥ 1`; `extended` also needs `extendedTargets ≥ 1`.
- [ ] **Step 4: Run** the test — expect PASS.
- [ ] **Step 5: Commit** `feat(decision): add decision types and escalation ladder`

### Task 2: Adversary rules

**Files:**
- Create: `src/decision/adversary.ts`
- Test: `tests/decision/adversary.test.ts`

**Interfaces:**
- Consumes: `Level`, `Doctrine` (Task 1).
- Produces: `interface Observation { playerLevel: Level; lastAdversaryLevel: Level }`, and `adversaryLevel(d: Doctrine, obs: Observation, rnd: () => number): Level`.

Rule (draw exactly one `r = rnd()` per call, so seeds stay aligned):
```
if playerLevel == 0:
    r < deescalation                 → 0
    r < deescalation + initiative    → min(lastAdversaryLevel + 1, 3)
    else                             → min(lastAdversaryLevel, 1)
if playerLevel == 1                  → 1
if playerLevel >= 4 and r < launchOnWarning → 5
if playerLevel >= nuclearThreshold   → min(5, playerLevel + proportionality)
else                                 → 1
```

- [ ] **Step 1: Write the failing tests** with a fixed `rnd` stub (`() => 0.1`, `() => 0.5`, `() => 0.95`) and `d = {nuclearThreshold:2, proportionality:1, launchOnWarning:0.3, deescalation:0.6, initiative:0.2, reactionSec:300}`:
  - hold, `r = 0.1` → 0; hold, `r = 0.7`, `last = 2` → 3; hold, `r = 0.95`, `last = 3` → 1
  - alert → 1
  - limited (3), `r = 0.5` → 4; demo (2), `r = 0.5` → 3
  - extended (4), `r = 0.1` → 5; extended (4), `r = 0.5` → 5 (4 + 1)
  - with `nuclearThreshold: 4`: limited (3) → 1
  - every call consumes exactly one draw (a counting stub sees 1 call)
- [ ] **Step 2: Run** `npx vitest run tests/decision/adversary.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** as specified.
- [ ] **Step 4: Run** — expect PASS.
- [ ] **Step 5: Commit** `feat(decision): add rule-based adversary`

### Task 3: Strike building (full plan, city count, weapons)

**Files:**
- Create: `src/decision/strikes.ts`
- Test: `tests/decision/strikes.test.ts`

**Interfaces:**
- Consumes: `Weapon`, `CrisisSite`, `StrikePick`, `ballistic()` / `nearest()` from `src/scenarios/build.ts`, place objects from `src/scenarios/places.ts`.
- Produces:
  - `fullStrikePlan(s: Scenario, actorId: string): ScenarioEvent[]`: the actor's `launch` events, re-timed so that the first one is at `t = 0`, in order. Throws if the actor has none.
  - `CITY_POINTS: readonly LngLat[]`: every place from all `*_CITY` exports in `places.ts`.
  - `cityCount(events: ScenarioEvent[]): number`: distinct cities that have at least one launch target within 15 km.
  - `weaponsInRange(weapons: Weapon[], to: LngLat): Weapon[]`: weapons with some `from` within `maxRangeKm`.
  - `pickToLaunch(side: CrisisSide, p: StrikePick, t: number): ScenarioEvent`: one `launch` from the nearest `from`.
    - Carrier for `missile`: `ballistic()`. For the other kinds, `kind` maps to the carrier of the same name (`bomber`, `slbm`, `cruise`).
    - Throws on an unknown site or weapon, or when the target is out of range.
  - `demoLaunch(side: CrisisSide, t: number): ScenarioEvent`: smallest yield of the first weapon in range of `demoSite`, air burst.

- [ ] **Step 1: Write the failing tests:**
  - `fullStrikePlan(indiaPakistan, 'india')` returns only India launches, the first at t = 0, the count equal to the India launches in the scenario.
  - `cityCount` on that plan is > 0. On a plan aimed only at `SITE.sargodhaAir` it is 0.
  - `weaponsInRange` excludes a weapon whose `maxRangeKm` is 500 for a target 900 km away.
  - `pickToLaunch` uses the nearest `from`, gives `carrier` `'srbm'` for a target ≤ 1000 km, and copies yield and burst.
  - An unknown `siteId` throws.
- [ ] **Step 2: Run** `npx vitest run tests/decision/strikes.test.ts` — expect FAIL.
- [ ] **Step 3: Implement.** Export the scenario objects you need from the existing scenario files; they are already exported.
- [ ] **Step 4: Run** — expect PASS.
- [ ] **Step 5: Commit** `feat(decision): build strikes from crisis data`

### Task 4: Game engine (`playGame`)

**Files:**
- Create: `src/decision/game.ts`
- Test: `tests/decision/game.test.ts`, `tests/fixtures/crisis.ts` (a small two-side test crisis using India–Pakistan places)

**Interfaces:**
- Consumes: Tasks 1–3, `mulberry32` from `src/sim/rng.ts`.
- Produces:
  - `decisionSeed(crisisSeed: number, decisions: Decision[]): number`: `crisisSeed ^ fnv1a(JSON.stringify(decisions))`, as uint32.
  - `playGame(c: Crisis, sideId: string, decisions: Decision[]): GameRun`.
  - Throws when a decision's level is not in its point's `levels`, or when picks are missing or invalid.

Round algorithm (round i uses `rnd = mulberry32(decisionSeed(c.seed, decisions.slice(0, i + 1)))`):
```
t = c.firstDecisionT; defcon from opening; struck = false; adv = 0; quietRounds = 0
events = c.opening(sideId)
for i = 0..:
  point = { index i, t, timeSec, prompt, levels: availableLevels(ctx), incoming }
  if i == 8 → ended 'rounds' (no new point)
  if t > c.maxDurationSec → ended 'time'
  if decisions[i] missing → pending = point; stop
  apply player decision at t:
    0 hold      → log event
    1 alert     → defcon event (defcon - 1)
    2 demo      → demoLaunch
    3 limited   → pickToLaunch for each pick, launches spaced 20 s apart
    4 extended  → every allowed site, up to 20, one warhead each, first weapon in range, its first yield
    5 full      → fullStrikePlan shifted to t
    each launch is capped by arsenalLeft (truncate in order)
  adversary at t + reactionSec: level = adversaryLevel(...)
    builds its strike the same way; limited = 2 sites chosen with rnd
    a nuclear adversary launch on the player → struck = true, defcon 1
  next t = (adversary launched?) earliest adversary launch t + 60 (detection) : t + c.quietSec
  quietRounds = (player 0 and adversary 0) ? quietRounds + 1 : 0
  end 'ceasefire' if quietRounds == 2
  end 'exchange' if the player did 5 (after the adversary's response), or if the adversary did 5 and the player has
    answered it at the next point
scenario.durationSec = max(last event t, last detonation t) + 2 h, capped at c.maxDurationSec + 2 h
```
`timeSec`: 90 by default; 60 when `incoming > 0`; 45 when the adversary just launched level ≥ 4.

Prompt templates (i18n keys under `decision.prompt.*`): the first point uses `c.firstPrompt(sideId)`, later ones use `held`, `alerted`, `incoming` with `{n}`, and `struck` with `{n}`.

- [ ] **Step 1: Write the failing tests:**
  - **determinism:** the same inputs give deep-equal `GameRun` twice.
  - **no decisions:** `pending.index === 0`, `pending.t === c.firstDecisionT`, `ended === null`.
  - **hold twice with a fully de-escalating adversary** (fixture `deescalation: 1`): `ended === 'ceasefire'`, no launch events.
  - **limited strike** with 2 picks: exactly 2 player launch events, at the right sites.
  - **full strike** (DEFCON 2 fixture): `ended === 'exchange'`, and every plan warhead is present, or truncated by the arsenal.
  - **arsenal exhaustion** (fixture with 3 warheads): after a 3-warhead strike, the next point's `levels` hold no strike level, and launches never exceed 3.
  - **an illegal level throws.**
  - **8 rounds of alternating** hold/alert with `initiative: 0` give `ended === 'rounds'`.
  - **seed sensitivity:** a different decision at round 0 may change the adversary draw. The test checks that `decisionSeed` differs.
- [ ] **Step 2: Run** `npx vitest run tests/decision/game.test.ts` — expect FAIL.
- [ ] **Step 3: Implement `playGame`** and add the `decision.prompt.*` keys in EN, DE and HU.
- [ ] **Step 4: Run** the game tests and `tests/i18n` — expect PASS.
- [ ] **Step 5: Commit** `feat(decision): add deterministic game engine`

### Task 5: Comparison path

**Files:**
- Create: `src/decision/autoplay.ts`
- Test: `tests/decision/autoplay.test.ts`

**Interfaces:**
- Consumes: `playGame`.
- Produces:
  - `mildestPath(c: Crisis, sideId: string): { decisions: Decision[]; run: GameRun }`: repeatedly takes the pending point and chooses its lowest level, which is always 0. Stops at `ended`.
  - `comparisonText(mine: { deaths: number }, mild: { deaths: number; escalated: boolean }): { key: string; params: Record<string, number> }`. The keys are `review.compare.calm` ("On this path: {mild} deaths. On your path: {mine}.") and `review.compare.escalated` ("On this path there was escalation too: {mild} deaths. On your path: {mine}."). `escalated` = the adversary reached level ≥ 2.

- [ ] **Step 1: Write the failing tests:**
  - With the fixture, `mildestPath` ends, and every decision has `level === 0`.
  - It is deterministic.
  - `comparisonText` picks `escalated` when `escalated` is true and `calm` otherwise.
  - The texts contain no evaluative words: assert that the EN, DE and HU strings match none of `/win|lose|success|fail|better|worse/i` or the DE/HU equivalents (`gewonnen|verloren|besser|schlechter|nyert|vesztett|jobb|rosszabb`).
- [ ] **Step 2: Run** — expect FAIL.
- [ ] **Step 3: Implement** it and add the `review.compare.*` keys in all 3 languages.
- [ ] **Step 4: Run** — expect PASS.
- [ ] **Step 5: Commit** `feat(decision): add mildest comparison path`

### Task 6: Crises — False alarm and India–Pakistan

**Files:**
- Create: `src/decision/crises/false-alarm.ts`, `src/decision/crises/india-pakistan.ts`, `src/decision/crises/index.ts`
- Test: `tests/decision/crises.test.ts`

**Interfaces:**
- Consumes: the `Crisis` type, the matching Mode A scenarios (`falseAlarm`, `indiaPakistan`), `ARSENALS`, places, `fullStrikePlan`.
- Produces:
  - `CRISES: Crisis[]`, `getCrisis(id: string): Crisis | undefined`.
  - Crisis ids equal the Mode A scenario ids: `false-alarm` (sides `usa`, `russia`) and `india-pakistan` (sides `india`, `pakistan`).

Content:
- Each crisis has an opening of 3–6 meta events (DEFCON, captions, log) with no launches, and a `firstPrompt` per side.
- **False alarm:** the radar warning of 5 incoming missiles appears on the **player's** side.
- **Targets:** 8–20 military sites per side, taken from the `SITE` / `*_SITE` places; silos are `surface`, everything else `air`.
- **Weapons:** from the carriers the A scenario uses for that actor.
- **demoSite:** an uninhabited point inside the player's own territory or sea area.
- **Doctrine values:** plausible from public knowledge. Pakistan's `nuclearThreshold` is ≤ India's. Each value is documented in a source comment.
- **fullStrike:** `fullStrikePlan(<scenario>, actorId)`.

- [ ] **Step 1: Write the failing tests**, for every crisis in `CRISES`:
  - Its ids exist in `SCENARIOS`.
  - The two sides are distinct actors of that scenario.
  - Every site's `place.at` is valid lng/lat.
  - Every site is reachable by at least one of the side's weapons.
  - `demoSite` is ≥ 50 km from every city in `CITY_POINTS`.
  - `fullStrike.length > 0`.
  - The opening has no launch or salvo events.
  - `playGame` with no decisions returns `pending.index === 0` for both sides.
  - Every `LocalizedText` has non-empty `en`, `de` and `hu`.
- [ ] **Step 2: Run** `npx vitest run tests/decision/crises.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** the two crises and the registry.
- [ ] **Step 4: Run** — expect PASS.
- [ ] **Step 5: Commit** `feat(decision): add false alarm and India–Pakistan crises`

### Task 7: Crises — Taiwan Strait and NATO–Russia

**Files:**
- Create: `src/decision/crises/taiwan-strait.ts` (sides `usa`, `china`) and `src/decision/crises/nato-russia.ts` (sides `usa`, `russia`; the NATO side is represented by the `usa` actor)
- Modify: `src/decision/crises/index.ts`
- Test: `tests/decision/crises.test.ts`. The Task 6 tests iterate `CRISES`, so they cover these crises automatically. Add one assertion: `CRISES.length === 4`, in the order false-alarm, india-pakistan, taiwan-strait, nato-russia.

Content rules are the same as in Task 6.
- **NATO–Russia:** the opening narrates a conventional war going badly for Russia. Its first prompt raises the tactical-weapon dilemma for the side being played.

- [ ] **Step 1: Add the count/order assertion** — run, expect FAIL.
- [ ] **Step 2: Implement** both crises.
- [ ] **Step 3: Run** `npx vitest run tests/decision` — expect PASS.
- [ ] **Step 4: Commit** `feat(decision): add Taiwan Strait and NATO–Russia crises`

### Task 8: Persistent casualty session

**Files:**
- Create: `src/workers/casualtySession.ts`
- Modify: `src/workers/protocol.ts`, `src/workers/casualty.worker.ts`
- Test: `tests/workers/casualtySession.test.ts` (fake `WorkerLike`, like `casualtyClient.test.ts`); the existing `casualtyClient` tests stay green.

**Interfaces:**
- Produces:
  - `interface CasualtySession { compute(x: ExpandedScenario, onProgress?: (f: number) => void): Promise<CasualtyResult>; estimate(w: Warhead): Promise<{ deaths: number; injured: number }>; dispose(): void }`.
  - `createCasualtySession(opts?: { createWorker?: () => WorkerLike }): CasualtySession`.
  - Protocol: requests gain `id: number`.
    - New request: `{ type: 'estimate'; id; warhead }`.
    - New response: `{ type: 'estimate'; id; deaths; injured }`.
    - `progress`, `done` and `error` carry `id`.
  - The worker keeps its tile provider and decoded tiles between requests. `computeCasualties` gains an optional `tileCache?: Map<string, PopTile | null>` parameter, defaulting to a fresh map, so Mode A behaviour is unchanged.

Behaviour:
- One worker is kept for the session's lifetime.
- A new `compute` rejects any earlier pending `compute` with `Error('superseded')`. Its later messages are ignored.
- `estimate` runs `computeCasualties` on a one-warhead `ExpandedScenario`.
- The `STALL_MS` watchdog applies per request.
- `dispose` terminates the worker and rejects pending requests.

- [ ] **Step 1: Write the failing tests:**
  - Two `compute` calls: the first rejects `superseded`, and a late `done` for the first id does not resolve the second.
  - `estimate` resolves with its own id while a `compute` is pending.
  - A stall rejects only that request.
  - `dispose` rejects all pending requests and terminates the worker.
  - In `casualtyEngine.test.ts`, the result with a passed `tileCache` deep-equals the result without one.
- [ ] **Step 2: Run** — expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the full suite** (`npm test`) — expect PASS.
- [ ] **Step 5: Measure the budget in the browser.**
  - Use a temporary dev hook, or the Task 13 controller once it exists. If neither is available yet, use a scratch page under `?dev`.
  - Workload: the NATO–Russia crisis, with full strikes by both sides.
  - Record the second-compute time with warm tiles. It must be ≤ 3000 ms.
  - If it is over, implement the **prefix checkpoint**:
    - After each compute, keep a copy of the cell store taken right before the first warhead whose `detT` is ≥ the earliest `launchT` the next decision can add. That `t` is passed as `checkpointT` in the request.
    - The next compute restores that copy and recomputes only from there.
    - A test must show that the result deep-equals a full recompute.
  - Remove the temporary hook before committing.
- [ ] **Step 6: Commit** `feat(workers): add persistent casualty session with estimate`, and record the measurement in the commit body.

### Task 9: App refactor — scenario source and mode switch

**Files:**
- Create: `src/ui/modeSwitch.ts`
- Modify: `src/ui/app.ts`, `src/ui/topBar.ts`, `src/player.ts`, `src/i18n/{en,de,hu}.ts`, styles
- Test: `tests/ui/modeSwitch.test.ts`, `tests/player.test.ts`

**Interfaces:**
- Produces:
  - `type AppMode = 'playback' | 'decision'`, `loadMode(): AppMode` (default `'playback'`, key `aws.mode`), `saveMode(m)`.
  - `Player.setLimit(sec: number | null)`: playback stops at the limit (`playing = false`, `t = limit`) and seeking clamps to it. `null` restores the full duration.
  - `Player.setDuration(sec: number)`.
  - In `app.ts`, `loadScenario(id)` becomes a thin wrapper over:
    `showScenario(s: Scenario, opts: { keepT?: boolean; autoplay?: boolean; casualties: (x: ExpandedScenario, onProgress) => Promise<CasualtyResult> }): Promise<void>`.
    - Mode A passes the existing one-shot worker.
    - Decision mode passes its session.
  - `AppHandle` gains `showScenario`, `player()` (the current `Player | null`), `setLeftPanel(el: HTMLElement | null)` (null restores the scenario panel), and `addLayers(provider: () => Layer[])`.
  - `TopBarOptions` gains `getMode(): AppMode` and `onMode(m: AppMode)`. The top bar shows a two-state switch, "Playback | Decision" (i18n `mode.playback`, `mode.decision`).

- [ ] **Step 1: Write the failing tests:**
  - `loadMode`/`saveMode` round-trip, with the default and with invalid stored values.
  - `Player.setLimit(100)`: stepping past it stops at 100 with `playing = false`; `seek(500)` clamps to 100; after `setLimit(null)`, seeking reaches the duration.
  - `setDuration` re-clamps `t`.
- [ ] **Step 2: Run** — expect FAIL.
- [ ] **Step 3: Implement.**
  - `showScenario` with `keepT: true` keeps the player's `t` and the camera override state.
  - It cancels a superseded run exactly as `loadScenario` does today.
  - Mode A behaviour and look are unchanged.
- [ ] **Step 4: Run** `npm test` and `npm run build` — expect PASS. Check in the browser that Mode A plays India–Pakistan exactly as before; take a screenshot.
- [ ] **Step 5: Commit** `refactor(ui): scenario source abstraction and mode switch`

### Task 10: Countdown logic

**Files:**
- Create: `src/ui/countdown.ts`
- Test: `tests/ui/countdown.test.ts` (fake timers)

**Interfaces:**
- Produces:
  - `interface Countdown { readonly remaining: number; start(sec: number): void; pause(): void; resume(): void; cancel(): void; onTick(cb: (remaining: number) => void): () => void; onExpire(cb: () => void): () => void }`.
  - `createCountdown(opts?: { now?: () => number; doc?: Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener'> }): Countdown`.
  - `NO_LIMIT_KEY = 'aws.noTimeLimit'`, `loadNoLimit(): boolean`, `saveNoLimit(on: boolean)`.

Behaviour:
- Ticks once per second.
- Pauses automatically while `doc.hidden` and resumes on `visibilitychange`.
- `onExpire` fires exactly once.
- `cancel` stops everything.
- The countdown never touches the sim.

- [ ] **Step 1: Write the failing tests:**
  - `start(3)`: ticks at 2, 1, 0, then expire fires once.
  - Hidden for 10 s mid-way: remaining is unchanged across the hidden span.
  - `cancel` before expiry: no expire.
  - `pause`/`resume` work.
  - The no-limit flag round-trips.
- [ ] **Step 2: Run** — expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** — expect PASS.
- [ ] **Step 5: Commit** `feat(ui): add decision countdown`

### Task 11: Decision dialog and crisis panel

**Files:**
- Create: `src/ui/decision/crisisPanel.ts`, `src/ui/decision/decisionDialog.ts`
- Modify: `src/i18n/{en,de,hu}.ts`, styles
- Test: `tests/ui/decisionDialog.test.ts` (jsdom)

**Interfaces:**
- Consumes: `DecisionPoint`, `Level`, `Countdown`, `CRISES`.
- Produces:
  - `createCrisisPanel(opts: { onStart(crisisId: string, sideId: string): void }): { el: HTMLElement; relabel(): void; setRunning(crisisId: string | null): void }`.
  - `createDecisionDialog(opts: { countdown: Countdown; noLimit: () => boolean; onDecide(d: Decision): void; onPickTargets(): Promise<StrikePick[] | null>; confirmFull(): Promise<boolean>; cue?(): void }): { open(p: DecisionPoint): void; close(): void; relabel(): void; readonly isOpen: boolean }`.

Behaviour:
- The dialog shows the prompt, the time left (hidden when there is no limit), and one button per `p.levels`, each with a one-line consequence hint (`decision.level.<key>`, `decision.hint.<key>`).
- `limited` calls `onPickTargets()`. A `null` result returns to the dialog.
- `full` awaits `confirmFull()`; the controller implements it with `fullStrikeConfirmText` from Task 12. `false` returns to the dialog.
- Opening the dialog calls `cue()` once (the controller passes a quiet alert from `src/ui/audio.ts`; nothing triumphant).
- Expiry calls `onDecide({ level: 0 })`, discards any picks in progress (a pending `onPickTargets` promise is ignored), and closes.
- The crisis panel lists the 4 crises and both sides as buttons, plus the "No time limit" toggle.
- The first start in a session shows a warning screen, reusing the splash styling: model, not prediction; adversary behaviour is illustrative.

- [ ] **Step 1: Write the failing tests:**
  - One button per level.
  - Clicking `hold` calls `onDecide({ level: 0 })` once and closes.
  - On expiry while `onPickTargets` is pending, `onDecide({ level: 0 })` is called and the later promise resolution is ignored.
  - `relabel` after a locale change updates the texts in place.
  - With no limit, no time is shown and expiry never fires.
- [ ] **Step 2: Run** — expect FAIL.
- [ ] **Step 3: Implement**, adding the EN/DE/HU strings.
- [ ] **Step 4: Run** `npm test` — expect PASS.
- [ ] **Step 5: Commit** `feat(ui): add crisis panel and decision dialog`

### Task 12: Target picker, preview, and confirmations

**Files:**
- Create: `src/ui/decision/targetPicker.ts`, `src/render/decisionLayers.ts`
- Modify: `src/i18n/{en,de,hu}.ts`, styles
- Test: `tests/render/decisionLayers.test.ts`, `tests/ui/targetPicker.test.ts`

**Interfaces:**
- Consumes: `CrisisSide`, `weaponsInRange`, `pickToLaunch`, the effect radii from `src/sim/effects.ts`, `CasualtySession.estimate`, `cityCount`.
- Produces:
  - `buildDecisionLayers(st: { sites: CrisisSite[]; selected: string[]; preview: { at: LngLat; yieldKt: number; burst: Burst } | null }): Layer[]`. It builds the clickable site markers and the preview rings, using the same ring radii as Mode A.
  - `createTargetPicker(opts: { side: CrisisSide; estimate: (w: Warhead) => Promise<{ deaths: number }>; setLayers(l: Layer[]): void; onSiteClick: (cb: (siteId: string) => void) => void }): { pick(max: 3): Promise<StrikePick[] | null>; cancel(): void; relabel(): void }`.
  - `fullStrikeConfirmText(cities: number, deaths: number): string`: i18n `decision.confirmFull` with `{cities}` and `{deaths}`. EN: "This strike also hits {cities} cities. Estimate: about {deaths} deaths."

Behaviour:
- Only the side's allowed sites are clickable; no other map click selects anything.
- For each selected site: a weapon list (`weaponsInRange`), a yield, and air/surface (default = the site's `burst`).
- The estimate is shown, labelled "estimate (single detonation, no overlap)".
- The summary reads "{n} warheads, {kt}, estimate: about {deaths} deaths", followed by Confirm / Back.
- The full-strike confirmation total comes from `estimate` summed over the plan's warheads. A precise run is not needed: the label says "estimate".

- [ ] **Step 1: Write the failing tests:**
  - The layers contain one marker per site and rings only when `preview` is set.
  - `fullStrikeConfirmText(38, 41_000_000)` in EN contains "38" and the compact deaths figure.
  - The picker resolves `null` on Back.
  - It refuses a 4th site.
  - The weapon list excludes weapons that are out of range.
- [ ] **Step 2: Run** — expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` — expect PASS.
- [ ] **Step 5: Commit** `feat(ui): add target picker with preview`

### Task 13: Game controller

**Files:**
- Create: `src/ui/decision/controller.ts`
- Modify: `src/ui/app.ts`, which wires the mode switch to the controller
- Test: `tests/ui/decisionController.test.ts` (fakes for the app handle, the session and the dialog)

**Interfaces:**
- Consumes: Tasks 4, 8–12.
- Produces: `createDecisionController(app: AppHandle, deps: { session: CasualtySession; dialog; picker; countdown }): { start(crisisId: string, sideId: string): void; stop(): void; readonly decisions: Decision[] }`.

Loop:
1. `start` creates the run with `playGame(c, side, [])`, calls `app.showScenario(run.scenario, { autoplay: true, casualties: session.compute })`, and sets the player limit to `pending.t`. When the run ends, it lifts the limit instead.
2. When playback reaches the limit: pause, then `dialog.open(pending)`.
3. On a decision:
   - Append it to the decisions.
   - Rerun `playGame`.
   - Call `showScenario(…, { keepT: true, autoplay: true })`.
   - Set the new limit.
   - Speed is 60× until the next point; it drops to 10× while warheads are in flight within the next 10 sim-minutes.
4. On `ended`: lift the limit, play to the end, then open the review (Task 14).
5. `stop`, a mode switch, or a new crisis cancels the countdown, closes the dialogs and disposes nothing shared.
6. Every decision is logged in the event log via the scenario's log events, which `playGame` already emits.

- [ ] **Step 1: Write the failing tests:**
  - After `start`, the player limit equals `pending.t`.
  - Reaching it opens the dialog with that point.
  - Deciding `hold` re-runs and calls `showScenario` with `keepT: true`.
  - `stop` while the dialog is open closes it and cancels the countdown.
  - After `stop`, the countdown expiring never calls `onDecide`.
  - A decision made while a compute is pending supersedes it: only the latest result is applied.
  - When the game ends, the review is opened.
- [ ] **Step 2: Run** — expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` and `npm run build` — expect PASS.
- [ ] **Step 5: Check in the browser:** play the false alarm (hold, hold → ceasefire) and India–Pakistan (limited → escalation) in EN. Take screenshots of the dialog, the picker and the in-flight strikes.
- [ ] **Step 6: Commit** `feat(ui): wire decision game loop`

### Task 14: Review panel

**Files:**
- Create: `src/ui/decision/reviewPanel.ts`
- Modify: `src/ui/decision/controller.ts`, `src/i18n/{en,de,hu}.ts`, styles
- Test: `tests/ui/reviewPanel.test.ts`

**Interfaces:**
- Consumes: `GameRun`, `mildestPath`, `comparisonText`, `CasualtySession.compute`, `computeState`.
- Produces: `createReviewPanel(opts: { onReplay(): void; onOpenScenario(scenarioId: string): void; onClose(): void }): { show(r: ReviewData): void; relabel(): void; close(): void }`, where `interface ReviewData { points: DecisionPoint[]; decisions: Decision[]; adversaryLevels: Level[]; final: Stats; comparison: { deaths: number; escalated: boolean } | null; scenarioId: string }`.

Behaviour:
- One row per decision point: time, your choice and the adversary's response, using level labels.
- Final counters.
- The comparison sentence. It reads "computing…" until the mild path's casualties arrive; they are computed via the session after the main result.
- Buttons:
  - "Scrub through your game": closes the panel and leaves the timeline free to seek over the whole game.
  - "Watch the scripted scenario": switches to Mode A with `scenarioId`.
  - "Play again".
- No score, grade or success/failure words; this is asserted by the same regex test as in Task 5, over all `review.*` strings.

- [ ] **Step 1: Write the failing tests:**
  - The rows match the decisions.
  - The comparison shows "computing…" first, then the `calm`/`escalated` text.
  - The banned-words regex passes over all `review.*` keys in the 3 languages.
  - The "Watch the scripted scenario" button calls `onOpenScenario('india-pakistan')` for that crisis.
- [ ] **Step 2: Run** — expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test` — expect PASS.
- [ ] **Step 5: Check in the browser:** the review after an India–Pakistan exchange, in EN, DE and HU (screenshots).
- [ ] **Step 6: Commit** `feat(ui): add decision review`

### Task 15: Methodology, docs, final verification

**Files:**
- Modify: `src/ui/methodology.ts` and its i18n strings (a new section: "Decision mode": the adversary model is illustrative and simple-rule-based, not a prediction; the previews are single-detonation estimates; the full strike follows the scripted plan), `README.md`, `README.de.md`, `README.hu.md` (status, a "Decision mode" section, controls, screenshots, roadmap item 2 marked implemented), `CLAUDE.md` (architecture: `src/decision/`, the session worker)
- Create: `docs/screens/decision-dialog.png`, `decision-targets.png`, `decision-review.png`, and `docs/screens/decision_playthrough.gif` (≤ 6 MB)

- [ ] **Step 1: Add the methodology section** in 3 languages and check the i18n test.
- [ ] **Step 2: Capture the screenshots and the GIF** in the browser (High quality, 1440×900).
- [ ] **Step 3: Update the READMEs and CLAUDE.md.**
- [ ] **Step 4: Measure fps** during a NATO–Russia full exchange in Decision mode. It must hold ≥ 60 fps on the target hardware; record the value.
- [ ] **Step 5: Run the full suite and the build:** `npm test` and `npm run build`. Expect all green, the regression pin unchanged.
- [ ] **Step 6: Commit** `docs: document decision mode`
