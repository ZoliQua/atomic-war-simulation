# Atomic War Simulation

**English** · [Deutsch](README.de.md) · [Magyar](README.hu.md)

> Cinematic, data-driven nuclear war simulation in the browser: fictional but realistic scenarios on a high-detail world map, with real population data and physics-based blast, thermal, radiation and fallout effects.

![The global exchange scenario three hours in: missile trajectories, detonations, live counters and the event log](docs/screens/global-exchange-peak.png)

**Status:** Mode A (scripted playback) is implemented: nine scenarios, the full interface in three languages, the methodology panel and optional audio. Mode B (Decision mode, interactive) is implemented too: four crises with a rule-based adversary and a review at the end. A 3D globe view is implemented as well: a Map / Globe switch over the map shows the same simulation on a sphere, with ballistic missiles drawn on arcs above the surface. Scenarios can be modified (Modify scenario) and shared as links. On phones and tablets (under 1200 px) the map fills the screen and the panels open over it from a tab bar under the timeline. A Global effects section estimates the long-term consequences (soot in the stratosphere, global cooling, people at risk of famine) with low, central and high values and the reasons for the range, and can show the cooling on the map as a schematic pattern. Background: the [design](docs/superpowers/specs/2026-12-06-atomic-war-simulation-design.md) (Hungarian) and the [implementation plan](docs/superpowers/plans/2026-12-06-atomic-war-simulation.md).

**Live:** [atomic-war-simulation.vercel.app](https://atomic-war-simulation.vercel.app)

**Keywords:** nuclear war · simulation · nuclear effects · data visualization · world map · deck.gl · WebGL · geospatial · population data · GHSL · Natural Earth · TypeScript · Vite · i18n

## What it is

A dark command-center interface around a detailed world map. Pick a scenario and watch it unfold on a timeline you can pause, speed up (1×–600×) and scrub: missile trajectories, detonations, expanding effect rings, drifting fallout plumes, and live counters for detonations, megatons, deaths, injuries and affected population.

![The India–Pakistan scenario in playback](docs/screens/india_pakistan_playback.gif)

This is an educational visualization of **model estimates**. It is **not a prediction** and not a targeting tool. Its tone is deliberately sombre.

## Scenarios

Switch the list between **Real only** and **Mixed**. Switching never unloads the scenario that is running.

| Year | Scenario | Kind |
| --- | --- | --- |
| 1962 | Cuba, October 1962 | Historical what-if |
| 1983 | Serpukhov-15, September 1983 | Historical what-if |
| 2026 | False alarm | Real states |
| 2027 | India–Pakistan (loaded at startup) | Real states |
| 2028 | NATO–Russia | Real states |
| 2029 | Global exchange | Real states |
| 2030 | Taiwan Strait | Real states |
| 2040 | North Pact vs Eurasian Union | Fictional blocs |
| 2047 | Fractured world | Fictional blocs |

The scenarios are fictional and rest on plausible public knowledge, not on real war plans. Arsenal sizes are rounded public estimates (FAS 2025). The two historical what-ifs follow a real moment, the B-59 submarine on 27 October 1962 and Stanislav Petrov's false alarm on 26 September 1983, with one decision taken the other way; they use the weapons of their year, name their sources in the captions, and say what happened in reality. Their casualties are estimated for the population of their year: each detonation's people are scaled by its country's population then, as a share of today's (World Bank / UN World Population Prospects).

## Controls

| Input | Action |
| --- | --- |
| `Space` | Play / pause |
| `←` / `→` | Seek ±1 minute (`Shift`: ±10 minutes) |
| `N` | Jump to just before the next event |
| Speed buttons | 1×, 10×, 60×, 600× |
| Timeline | Click or drag to scrub |
| Click a detonation | Details: party, carrier, yield, burst type, time, effect radii and casualties |
| Layers panel | Toggle trajectories, effect rings, fallout, city names, population density |
| Top bar | Language (EN / DE / HU), quality (Normal / High), sound (off by default), methodology |

## Decision mode

Mode B puts the viewer in the position of one side of a crisis. Switch to **Decision mode** in the top bar, take a side and decide at each decision point while the simulation is paused. The aim is to show how little room there is and how much each step costs, not to win. There is no score, no winner and no ranking.

![The decision dialog during the false alarm crisis](docs/screens/decision-dialog.png)

**Crises and sides** (real states only; the Real / Mixed filter does not apply):

| Crisis | Sides |
| --- | --- |
| False alarm | United States / Russia |
| India–Pakistan | India / Pakistan |
| Taiwan Strait | United States / China |
| NATO–Russia | NATO (United States) / Russia |

**Escalation ladder.** The same six levels apply everywhere: hold, raise alert, demonstration, limited strike (one to three military sites you choose), extended strike (a wide set of military sites) and full strike. Which levels are offered depends on the alert level (DEFCON), on whether your side has been struck and on the warheads left. The full strike follows the scripted plan of the matching Mode A scenario, compressed in time, without its warning shot, and also hits cities; you never choose cities. Before you confirm, the dialog states how many cities are hit and an estimate of the deaths.

**Timer.** Each decision has a countdown (45 to 90 seconds). When it runs out, the default step is to hold, and the dialog says so beforehand. The timer pauses while the browser tab is hidden. **No time limit** switches the countdown off.

![Choosing targets with a preview of effect radii and estimated deaths](docs/screens/decision-targets.png)

For a limited strike you click marked military sites on the map, pick a weapon, yield and burst type for each, and see effect rings and a single-detonation estimate before you confirm. The adversary follows simple, illustrative doctrine rules with seeded randomness; the same crisis, side and decisions always give the same run. It is not a prediction.

**Review.** At the end, the review panel lists every decision point, your choice and the answer that followed, the final figures and a scrubbable timeline of the whole run. It compares the result with a path of holding at every decision point (a text comparison, not an assessment), and links to the matching scripted scenario.

![The review panel at the end of a crisis](docs/screens/decision-review.png)

![A short playthrough of Decision mode](docs/screens/decision_playthrough.gif)

**Controls in Decision mode**

| Input | Action |
| --- | --- |
| Mode switch (top bar) | Playback / Decision mode |
| Crisis panel | Choose a crisis, a side and, optionally, *No time limit*; *End this crisis* while a run is in progress |
| Decision dialog | Choose a level; `Confirm` or `Back` |
| Marked sites on the map | Click to add or remove a target (at most three) |
| Review panel | Scrub the timeline, watch the scripted scenario, run the crisis again or go back to the crises |
| `Esc` | Close the opening notice |

## Globe view

The Map / Globe switch in the top-left corner of the map shows the same simulation on a 3D globe, in both modes. Distances and great-circle routes read as they are, and ballistic missiles are drawn on arcs above the surface (the heights are illustrative). The choice is remembered.

![NATO–Russia on the globe: missiles cross the Arctic toward North America](docs/screens/globe.png)

## Modify and share

**Modify scenario** in the left panel asks "what if" of the loaded scenario: how much of each side's plan is launched (none to all), the yield of every warhead (25–200 %), the burst height (air or surface for all) and the wind that carries the fallout. Targets, flight paths and timing stay the scenario's own: the editor scales and changes the scenario's strikes, it never picks targets. A modified version says so in the panel and in the event log; its captions still describe the original scenario.

While a modified version is on screen, **Compared with the original** in the right panel puts its counters next to the original's at the same moment of the timeline (detonations, yield, deaths, injured, affected, with the difference), and gives the deaths by the end of both. The original is computed with the same model in a second worker.

**Share** in the top bar copies a link to what is on screen. In Playback it holds the scenario, the moment and any changes; in Decision mode it holds the crisis, the side and every decision so far, and opening it replays the same run (the same decisions always give the same run) up to the next decision point, or to the review of a finished run. The state lives in the link's fragment (after `#`), so nothing is sent to a server.

**Report** in the top bar prints a report of what is on screen: the scenario (or the crisis and your decisions), the moment, any changes, the counters, the global-effect estimates with their ranges, a summary of the methodology, the sources and a link that reopens the run. The browser's print dialog can save it as a PDF, for teaching or discussion. The report is built in the page; nothing is sent anywhere.

The editor can also assume that most people shelter from fallout (cellars, about ten times less dose). The map shows the areas assumed to burn (fire areas, as a layer), and the counters are followed by an estimate of further fallout deaths on days 3–14, kept out of the counters.

## Screenshots

| | |
| --- | --- |
| ![Zoomed in on Lahore](docs/screens/ip-lahore-zoom.png) | ![Fallout plumes at regional scale](docs/screens/ip-fallout-regional.png) |
| ![Final statistics of India–Pakistan](docs/screens/ip-final-stats.png) | ![Taiwan Strait](docs/screens/taiwan-strait.png) |
| ![Fractured world, 2047](docs/screens/fractured-world-2047.png) | ![Methodology panel](docs/screens/methodology.png) |

## Getting started

```bash
npm install
npm run data   # downloads and preprocesses Natural Earth + GHSL population (large, one-time)
npm run dev
```

`npm run data` downloads about 480 MB and writes about 65 MB of gzipped 5° population tiles to `public/data/` (gitignored). It needs the system `unzip`. Other commands: `npm test` (Vitest), `npm run build` (type check and production build), `npm run benchmark` (the model against published studies, on the real population grid; needs `npm run data`), `npm run e2e` (Playwright end-to-end tests in Chromium; run `npx playwright install chromium` once; they serve small stand-ins for the data, so they run without `npm run data`). GitHub Actions runs the unit tests, the build and the end-to-end tests on every push to `main` and every pull request.

The app runs fully client-side: no backend, and no requests beyond its own origin at runtime. Fonts are bundled.

Deploying: the population data is not in git, so the site is built locally and uploaded prebuilt: `vercel build --prod`, then `vercel deploy --prebuilt --prod`. `vercel.json` sets the cache headers and turns off deploys on git push (those builds would have no population data).

## Methodology in short

The full text is in the app (Methodology). In brief:

- **Blast, heat, radiation:** ranges scale from 1 kt reference values with the cube root of the yield (Glasstone & Dolan, *The Effects of Nuclear Weapons*, 1977), with separate air-burst and surface-burst curves.
- **Casualties:** every population cell of about 1 km is evaluated from its geodesic distance to each detonation, using continuous dose–response curves derived from OTA, *The Effects of Nuclear War* (1979). Survival probabilities are multiplied per cell, so nobody is counted twice.
- **Fallout:** a deliberately simplified model of nested elliptical bands (lethal, severe, light) under one uniform wind, for surface bursts only, followed for 48 hours. It is not a WSEG-10 or HPAC calculation.
- **Estimated beside the counters, never in them:** fallout deaths on days 3–14; the areas assumed to burn; global effects (soot, cooling, food calories and people at risk of famine, after Xia et al. 2022, scaled to the world population of the scenario's year); and **Health care and buildings**: the people in the severe (5 psi and more) and moderate (2–5 psi) damage zones, hospital beds destroyed or unusable, physicians among the casualties and injured per remaining hospital bed in the countries hit hardest, from national averages (World Bank).
- **Historical population:** the population grid shows 2025; the 1962 and 1983 scenarios scale each detonation's people by its country's population in that year (World Bank / UN World Population Prospects, today's borders).
- **Compared with published studies:** the Methodology panel has a table that sets the model next to OTA 1979 (Detroit, Leningrad, effect radii), Toon et al. 2007 and 2019, Princeton's Plan A and Xia et al. 2022. For example, the India–Pakistan scenario gives about 57 million prompt deaths, inside the 50–125 million of Toon et al. 2019, and the 5 psi radius of 1 Mt is 6.7 km against OTA's 7.0 km. `npm run benchmark` recomputes the figures that need the population grid and fails if any moves more than 2.5 times away from the published value.
- **Not modelled:** the collapse of infrastructure and supply (power, water, fuel, transport) and the later deaths it would cause, long-term cancers, electromagnetic pulse and evacuation. Civil defence is reduced to one option, sheltering from fallout.
- **Determinism:** the same scenario at the same time always shows the same state, whether reached by playback or by seeking. Every warhead is drawn and counted.

## Roadmap

1. Mode A: cinematic playback (implemented)
2. Mode B: Decision mode (crises, choose military targets, rule-based adversary, review) (implemented)
3. 3D globe view (implemented)
4. Scenario editor and shareable links (implemented)

## Data and attribution

- Natural Earth: public domain.
- GHSL GHS-POP R2023A (epoch 2025, 30 arc-second), European Commission, Joint Research Centre (JRC): CC BY 4.0. Processed into tiles for this application.
- Arsenal sizes: rounded public estimates (Federation of American Scientists, Status of World Nuclear Forces, 2025).
- Effect models: Glasstone & Dolan 1977; OTA 1979.
- Population by year, hospital beds and physicians: World Bank, World Development Indicators (CC BY 4.0), in `src/data/countryStats.ts` (`npm run country-stats` rebuilds it).

## Contributing

Please read the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE)
