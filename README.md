# Atomic War Simulation

**English** · [Deutsch](README.de.md) · [Magyar](README.hu.md)

> Cinematic, data-driven nuclear war simulation in the browser: fictional but realistic scenarios on a high-detail world map, with real population data and physics-based blast, thermal, radiation and fallout effects.

![The global exchange scenario three hours in: missile trajectories, detonations, live counters and the event log](docs/screens/global-exchange-peak.png)

**Status:** Mode A (scripted playback) is implemented: seven scenarios, the full interface in three languages, the methodology panel and optional audio. Mode B and a 3D globe are planned (see the [roadmap](#roadmap)). Background: the [design](docs/superpowers/specs/2026-12-06-atomic-war-simulation-design.md) (Hungarian) and the [implementation plan](docs/superpowers/plans/2026-12-06-atomic-war-simulation.md).

**Keywords:** nuclear war · simulation · nuclear effects · data visualization · world map · deck.gl · WebGL · geospatial · population data · GHSL · Natural Earth · TypeScript · Vite · i18n

## What it is

A dark command-center interface around a detailed world map. Pick a scenario and watch it unfold on a timeline you can pause, speed up (1×–600×) and scrub: missile trajectories, detonations, expanding effect rings, drifting fallout plumes, and live counters for detonations, megatons, deaths, injuries and affected population.

![The India–Pakistan scenario in playback](docs/screens/india_pakistan_playback.gif)

This is an educational visualization of **model estimates**. It is **not a prediction** and not a targeting tool. Its tone is deliberately sombre.

## Scenarios

Switch the list between **Real only** and **Mixed**. Switching never unloads the scenario that is running.

| Year | Scenario | Kind |
| --- | --- | --- |
| 2026 | False alarm | Real states |
| 2027 | India–Pakistan (loaded at startup) | Real states |
| 2028 | NATO–Russia | Real states |
| 2029 | Global exchange | Real states |
| 2030 | Taiwan Strait | Real states |
| 2040 | North Pact vs Eurasian Union | Fictional blocs |
| 2047 | Fractured world | Fictional blocs |

The scenarios are fictional and rest on plausible public knowledge, not on real war plans. Arsenal sizes are rounded public estimates (FAS 2025).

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

`npm run data` downloads about 480 MB and writes about 65 MB of gzipped 5° population tiles to `public/data/` (gitignored). It needs the system `unzip`. Other commands: `npm test` (Vitest), `npm run build` (type check and production build).

The app runs fully client-side: no backend, and no requests beyond its own origin at runtime. Fonts are bundled.

## Methodology in short

The full text is in the app (Methodology). In brief:

- **Blast, heat, radiation:** ranges scale from 1 kt reference values with the cube root of the yield (Glasstone & Dolan, *The Effects of Nuclear Weapons*, 1977), with separate air-burst and surface-burst curves.
- **Casualties:** every population cell of about 1 km is evaluated from its geodesic distance to each detonation, using continuous dose–response curves derived from OTA, *The Effects of Nuclear War* (1979). Survival probabilities are multiplied per cell, so nobody is counted twice.
- **Fallout:** a deliberately simplified model of nested elliptical bands (lethal, severe, light) under one uniform wind, for surface bursts only, followed for 48 hours. It is not a WSEG-10 or HPAC calculation.
- **Not modelled:** fires and firestorms, infrastructure collapse, long-term cancers, electromagnetic pulse, evacuation and civil defence, and climate effects such as nuclear winter and famine. Public studies suggest these could affect far more people than the immediate effects; no number for them is included in the counters.
- **Determinism:** the same scenario at the same time always shows the same state, whether reached by playback or by seeking. Every warhead is drawn and counted.

## Roadmap

1. Mode A: cinematic playback (implemented)
2. Mode B: interactive command mode (choose targets, rule-based adversary)
3. 3D globe view
4. Scenario editor and shareable links

## Data and attribution

- Natural Earth: public domain.
- GHSL GHS-POP R2023A (epoch 2025, 30 arc-second), European Commission, Joint Research Centre (JRC): CC BY 4.0. Processed into tiles for this application.
- Arsenal sizes: rounded public estimates (Federation of American Scientists, Status of World Nuclear Forces, 2025).
- Effect models: Glasstone & Dolan 1977; OTA 1979.

## Contributing

Please read the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE)
