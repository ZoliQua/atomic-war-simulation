# Atomic War Simulation

**English** · [Deutsch](README.de.md) · [Magyar](README.hu.md)

> Cinematic, data-driven nuclear war simulation in the browser: fictional but realistic scenarios on a high-detail world map, with real population data and physics-based blast, thermal, radiation and fallout effects.

**Status:** planning complete, implementation starting. See the [design](docs/superpowers/specs/2026-12-06-atomic-war-simulation-design.md) (Hungarian) and the [implementation plan](docs/superpowers/plans/2026-12-06-atomic-war-simulation.md).

**Keywords:** nuclear war · simulation · nuclear effects · data visualization · world map · deck.gl · WebGL · geospatial · population data · GHSL · Natural Earth · TypeScript · Vite · i18n

## What it is

A dark command-center interface around a detailed world map. Pick a scenario and watch it unfold on a timeline you can pause, speed up (1×–600×) and scrub: missile trajectories, detonations, expanding effect rings, drifting fallout plumes, and live counters for detonations, megatons, deaths, injuries and affected population.

- **7 scenarios:** 5 with real nuclear-armed states in fictional conflicts (India–Pakistan, NATO–Russia, false alarm, Taiwan Strait, global exchange) and 2 with fictional power blocs in imagined futures (2040, 2047). Switch the list between **Real only** and **Mixed**.
- **Real population data:** GHSL GHS-POP at ~1 km resolution; casualties are computed cell by cell from geodesic distance and continuous dose–response curves.
- **Physics-based ranges:** overpressure, thermal fluence and initial radiation scale with yield and burst type (Glasstone & Dolan 1977); casualty fractions are based on OTA 1979.
- **Three languages:** English (default), German, Hungarian.
- Runs fully client-side. No backend and no external requests at runtime.

This is an educational visualization of **model estimates**, not a prediction and not a targeting tool. Its tone is deliberately sombre.

## Getting started

```bash
npm install
npm run data   # downloads and preprocesses Natural Earth + GHSL population (large, one-time)
npm run dev
```

## Roadmap

1. Mode A: cinematic playback (current)
2. Mode B: interactive command mode (choose targets, rule-based adversary)
3. 3D globe view

## Data and attribution

- Natural Earth: public domain.
- GHSL GHS-POP R2023A (epoch 2025, 30 arc-second), European Commission JRC: CC BY 4.0. `npm run data` downloads ~480 MB and writes ~65 MB of gzipped 5° tiles to `public/data/pop/` (gitignored); needs the system `unzip`.
- Arsenal sizes: rounded public estimates (Federation of American Scientists, 2025).

## Contributing

Please read the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE)
