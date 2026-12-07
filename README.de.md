# Atomkriegssimulation

[English](README.md) · **Deutsch** · [Magyar](README.hu.md)

> Filmische, datengestützte Atomkriegssimulation im Browser: fiktive, aber realistische Szenarien auf einer hochdetaillierten Weltkarte mit echten Bevölkerungsdaten und physikalisch begründeten Druck-, Hitze-, Strahlungs- und Fallout-Effekten.

![Das Szenario Globaler Schlagabtausch drei Stunden nach Beginn: Raketenbahnen, Detonationen, Live-Zähler und Ereignisprotokoll](docs/screens/global-exchange-peak.png)

**Status:** Modus A (geskriptete Wiedergabe) ist umgesetzt: sieben Szenarien, die vollständige Oberfläche in drei Sprachen, das Methodik-Fenster und optionaler Ton. Modus B und ein 3D-Globus sind geplant (siehe [Fahrplan](#fahrplan)). Hintergrund: der [Entwurf](docs/superpowers/specs/2026-12-06-atomic-war-simulation-design.md) (ungarisch) und der [Umsetzungsplan](docs/superpowers/plans/2026-12-06-atomic-war-simulation.md) (englisch).

**Schlagwörter:** Atomkrieg · Simulation · Kernwaffenwirkung · Datenvisualisierung · Weltkarte · deck.gl · WebGL · Geodaten · Bevölkerungsdaten · GHSL · Natural Earth · TypeScript · Vite · i18n

## Was es ist

Eine dunkle Kommandozentralen-Oberfläche rund um eine detaillierte Weltkarte. Man wählt ein Szenario und verfolgt es auf einer Zeitleiste, die sich anhalten, beschleunigen (1×–600×) und spulen lässt: Raketenbahnen, Detonationen, sich ausbreitende Wirkungsringe, treibende Fallout-Fahnen und Live-Zähler für Detonationen, Megatonnen, Tote, Verletzte und betroffene Bevölkerung.

![Das Szenario Indien–Pakistan in der Wiedergabe](docs/screens/india_pakistan_playback.gif)

Dies ist eine Bildungsvisualisierung von **Modellschätzungen**. Sie ist **keine Vorhersage** und kein Zielplanungswerkzeug. Der Ton ist bewusst ernst gehalten.

## Szenarien

Die Liste lässt sich zwischen **Nur real** und **Gemischt** umschalten. Das Umschalten entlädt das laufende Szenario nicht.

| Jahr | Szenario | Art |
| --- | --- | --- |
| 2026 | Fehlalarm | Reale Staaten |
| 2027 | Indien–Pakistan (beim Start geladen) | Reale Staaten |
| 2028 | NATO–Russland | Reale Staaten |
| 2029 | Globaler Schlagabtausch | Reale Staaten |
| 2030 | Taiwanstraße | Reale Staaten |
| 2040 | Nordpakt gegen Eurasische Union | Fiktive Blöcke |
| 2047 | Zersplitterte Welt | Fiktive Blöcke |

Die Szenarien sind fiktiv und stützen sich auf plausibles öffentliches Wissen, nicht auf reale Kriegspläne. Arsenalgrößen sind gerundete öffentliche Schätzungen (FAS 2025).

## Bedienung

| Eingabe | Wirkung |
| --- | --- |
| `Leertaste` | Wiedergabe / Pause |
| `←` / `→` | ±1 Minute spulen (`Umschalt`: ±10 Minuten) |
| `N` | Kurz vor das nächste Ereignis springen |
| Geschwindigkeitstasten | 1×, 10×, 60×, 600× |
| Zeitleiste | Klicken oder ziehen zum Spulen |
| Detonation anklicken | Details: Partei, Träger, Sprengkraft, Detonationsart, Zeit, Wirkungsradien und Opfer |
| Ebenen-Fenster | Flugbahnen, Wirkungsradien, Fallout, Städtenamen und Bevölkerungsdichte ein- und ausblenden |
| Kopfleiste | Sprache (EN / DE / HU), Qualität (Normal / Hoch), Ton (standardmäßig aus), Methodik |

## Screenshots

| | |
| --- | --- |
| ![Nahaufnahme von Lahore](docs/screens/ip-lahore-zoom.png) | ![Fallout-Fahnen im regionalen Maßstab](docs/screens/ip-fallout-regional.png) |
| ![Abschlussstatistik Indien–Pakistan](docs/screens/ip-final-stats.png) | ![Taiwanstraße](docs/screens/taiwan-strait.png) |
| ![Zersplitterte Welt, 2047](docs/screens/fractured-world-2047.png) | ![Methodik-Fenster](docs/screens/methodology.png) |

## Erste Schritte

```bash
npm install
npm run data   # lädt und verarbeitet Natural Earth + GHSL-Bevölkerung (groß, einmalig)
npm run dev
```

`npm run data` lädt ca. 480 MB herunter und schreibt ca. 65 MB gzip-komprimierte 5°-Bevölkerungskacheln nach `public/data/` (per gitignore ausgeschlossen). Benötigt wird das System-Programm `unzip`. Weitere Befehle: `npm test` (Vitest), `npm run build` (Typprüfung und Produktions-Build).

Die App läuft vollständig im Browser: ohne Backend und ohne Anfragen außerhalb des eigenen Ursprungs. Schriften sind eingebunden.

## Methodik in Kürze

Der vollständige Text steht in der App (Methodik). Kurz gefasst:

- **Druckwelle, Hitze, Strahlung:** Die Reichweiten skalieren aus 1-kt-Referenzwerten mit der dritten Wurzel der Sprengkraft (Glasstone & Dolan, *The Effects of Nuclear Weapons*, 1977), getrennt für Luft- und Bodendetonationen.
- **Opfer:** Jede Bevölkerungszelle von etwa 1 km wird anhand ihrer geodätischen Entfernung zu jeder Detonation bewertet, mit stetigen Dosis-Wirkungs-Kurven nach OTA, *The Effects of Nuclear War* (1979). Überlebenswahrscheinlichkeiten werden je Zelle multipliziert, niemand wird doppelt gezählt.
- **Fallout:** ein bewusst vereinfachtes Modell aus verschachtelten elliptischen Zonen (tödlich, schwer, leicht) bei einem einheitlichen Wind, nur für Bodendetonationen und über 48 Stunden verfolgt. Es ist keine WSEG-10- oder HPAC-Rechnung.
- **Nicht modelliert:** Brände und Feuerstürme, Zusammenbruch der Infrastruktur, Spätkrebs, elektromagnetischer Puls, Evakuierung und Zivilschutz sowie Klimafolgen wie nuklearer Winter und Hungersnot. Öffentliche Studien legen nahe, dass davon weit mehr Menschen betroffen sein könnten als von den unmittelbaren Wirkungen; in den Zählern ist dafür keine Zahl enthalten.
- **Determinismus:** Dasselbe Szenario zum selben Zeitpunkt zeigt immer denselben Zustand, ob per Wiedergabe oder Spulen erreicht. Jeder Sprengkopf wird gezeichnet und gezählt.

## Fahrplan

1. Modus A: filmische Wiedergabe (umgesetzt)
2. Modus B: interaktiver Kommandomodus (Zielauswahl, regelbasierter Gegner)
3. 3D-Globus-Ansicht
4. Szenario-Editor und teilbare Links

## Daten und Quellen

- Natural Earth: gemeinfrei.
- GHSL GHS-POP R2023A (Epoche 2025, 30 Bogensekunden), Europäische Kommission, Gemeinsame Forschungsstelle (JRC): CC BY 4.0. Für diese Anwendung zu Kacheln aufbereitet.
- Arsenalgrößen: gerundete öffentliche Schätzungen (Federation of American Scientists, Status of World Nuclear Forces, 2025).
- Wirkungsmodelle: Glasstone & Dolan 1977; OTA 1979.

## Mitwirken

Bitte den [Verhaltenskodex](CODE_OF_CONDUCT.md) lesen.

## Lizenz

[MIT](LICENSE)
