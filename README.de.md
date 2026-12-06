# Atomkriegssimulation

[English](README.md) · **Deutsch** · [Magyar](README.hu.md)

> Filmische, datengestützte Atomkriegssimulation im Browser: fiktive, aber realistische Szenarien auf einer hochdetaillierten Weltkarte mit echten Bevölkerungsdaten und physikalisch begründeten Druck-, Hitze-, Strahlungs- und Fallout-Effekten.

**Status:** Planung abgeschlossen, Umsetzung beginnt. Siehe [Entwurf](docs/superpowers/specs/2026-12-06-atomic-war-simulation-design.md) (ungarisch) und [Umsetzungsplan](docs/superpowers/plans/2026-12-06-atomic-war-simulation.md) (englisch).

**Schlagwörter:** Atomkrieg · Simulation · Kernwaffenwirkung · Datenvisualisierung · Weltkarte · deck.gl · WebGL · Geodaten · Bevölkerungsdaten · GHSL · Natural Earth · TypeScript · Vite · i18n

## Was es ist

Eine dunkle Kommandozentralen-Oberfläche rund um eine detaillierte Weltkarte. Man wählt ein Szenario und verfolgt es auf einer Zeitleiste, die sich anhalten, beschleunigen (1×–600×) und spulen lässt: Raketenbahnen, Detonationen, sich ausbreitende Wirkungsringe, treibende Fallout-Fahnen und Live-Zähler für Detonationen, Megatonnen, Tote, Verletzte und betroffene Bevölkerung.

- **7 Szenarien:** 5 mit realen Atommächten in fiktiven Konflikten (Indien–Pakistan, NATO–Russland, Fehlalarm, Taiwanstraße, globaler Schlagabtausch) und 2 mit fiktiven Machtblöcken in erdachten Zukünften (2040, 2047). Die Liste lässt sich zwischen **Nur real** und **Gemischt** umschalten.
- **Echte Bevölkerungsdaten:** GHSL GHS-POP mit ~1 km Auflösung; die Opferzahlen werden Zelle für Zelle aus der geodätischen Entfernung und stetigen Dosis-Wirkungs-Kurven berechnet.
- **Physikalisch begründete Reichweiten:** Überdruck, Wärmestrahlung und Anfangsstrahlung skalieren mit Sprengkraft und Detonationsart (Glasstone & Dolan 1977); die Opferanteile stützen sich auf OTA 1979.
- **Drei Sprachen:** Englisch (Standard), Deutsch, Ungarisch.
- Läuft vollständig im Browser, ohne Backend und ohne externe Anfragen zur Laufzeit.

Dies ist eine Bildungsvisualisierung von **Modellschätzungen**, keine Vorhersage und kein Zielplanungswerkzeug. Der Ton ist bewusst ernst gehalten.

## Erste Schritte

```bash
npm install
npm run data   # lädt und verarbeitet Natural Earth + GHSL-Bevölkerung (groß, einmalig)
npm run dev
```

## Fahrplan

1. Modus A: filmische Wiedergabe (aktuell)
2. Modus B: interaktiver Kommandomodus (Zielauswahl, regelbasierter Gegner)
3. 3D-Globus-Ansicht

## Daten und Quellen

- Natural Earth: gemeinfrei.
- GHSL GHS-POP R2023A (Epoche 2025, 30 Bogensekunden), Gemeinsame Forschungsstelle der Europäischen Kommission: CC BY 4.0. `npm run data` lädt ca. 480 MB herunter und schreibt ca. 65 MB gzip-komprimierte 5°-Kacheln nach `public/data/pop/` (per gitignore ausgeschlossen); benötigt das System-Programm `unzip`.
- Arsenalgrößen: gerundete öffentliche Schätzungen (Federation of American Scientists, 2025).

## Mitwirken

Bitte den [Verhaltenskodex](CODE_OF_CONDUCT.md) lesen.

## Lizenz

[MIT](LICENSE)
