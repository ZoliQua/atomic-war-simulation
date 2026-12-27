# Atomkriegssimulation

[English](README.md) · **Deutsch** · [Magyar](README.hu.md)

> Filmische, datengestützte Atomkriegssimulation im Browser: fiktive, aber realistische Szenarien auf einer hochdetaillierten Weltkarte mit echten Bevölkerungsdaten und physikalisch begründeten Druck-, Hitze-, Strahlungs- und Fallout-Effekten.

![Das Szenario Globaler Schlagabtausch drei Stunden nach Beginn: Raketenbahnen, Detonationen, Live-Zähler und Ereignisprotokoll](docs/screens/global-exchange-peak.png)

**Status:** Modus A (geskriptete Wiedergabe) ist umgesetzt: neun Szenarien, die vollständige Oberfläche in drei Sprachen, das Methodik-Fenster und optionaler Ton. Auch Modus B (Entscheidungsmodus, interaktiv) ist umgesetzt: vier Krisen mit regelbasiertem Gegner und eine Auswertung am Ende. Auch eine 3D-Globus-Ansicht ist umgesetzt: Ein Umschalter Karte / Globus über der Karte zeigt dieselbe Simulation auf einer Kugel, ballistische Raketen fliegen dort auf Bögen über der Oberfläche. Szenarien lassen sich verändern (Szenario verändern) und als Link teilen. Auf Telefonen und Tablets (unter 1200 px) füllt die Karte den Bildschirm, die Bereiche öffnen sich über ihr aus einer Leiste unter der Zeitleiste. Der Bereich Globale Folgen schätzt die Langzeitfolgen (Ruß in der Stratosphäre, globale Abkühlung, vom Hunger bedrohte Menschen) mit niedrigen, mittleren und hohen Werten samt den Gründen für die Spanne und kann die Abkühlung als schematisches Muster auf der Karte zeigen. Hintergrund: der [Entwurf](docs/superpowers/specs/2026-12-06-atomic-war-simulation-design.md) (ungarisch) und der [Umsetzungsplan](docs/superpowers/plans/2026-12-06-atomic-war-simulation.md) (englisch).

**Online:** [atomic-war-simulation.vercel.app](https://atomic-war-simulation.vercel.app)

**Schlagwörter:** Atomkrieg · Simulation · Kernwaffenwirkung · Datenvisualisierung · Weltkarte · deck.gl · WebGL · Geodaten · Bevölkerungsdaten · GHSL · Natural Earth · TypeScript · Vite · i18n

## Was es ist

Eine dunkle Kommandozentralen-Oberfläche rund um eine detaillierte Weltkarte. Man wählt ein Szenario und verfolgt es auf einer Zeitleiste, die sich anhalten, beschleunigen (1×–600×) und spulen lässt: Raketenbahnen, Detonationen, sich ausbreitende Wirkungsringe, treibende Fallout-Fahnen und Live-Zähler für Detonationen, Megatonnen, Tote, Verletzte und betroffene Bevölkerung.

![Das Szenario Indien–Pakistan in der Wiedergabe](docs/screens/india_pakistan_playback.gif)

Dies ist eine Bildungsvisualisierung von **Modellschätzungen**. Sie ist **keine Vorhersage** und kein Zielplanungswerkzeug. Der Ton ist bewusst ernst gehalten.

## Szenarien

Die Liste lässt sich zwischen **Nur real** und **Gemischt** umschalten. Das Umschalten entlädt das laufende Szenario nicht.

| Jahr | Szenario | Art |
| --- | --- | --- |
| 1962 | Kuba, Oktober 1962 | Historische Alternative |
| 1983 | Serpuchow-15, September 1983 | Historische Alternative |
| 2026 | Fehlalarm | Reale Staaten |
| 2027 | Indien–Pakistan (beim Start geladen) | Reale Staaten |
| 2028 | NATO–Russland | Reale Staaten |
| 2029 | Globaler Schlagabtausch | Reale Staaten |
| 2030 | Taiwanstraße | Reale Staaten |
| 2040 | Nordpakt gegen Eurasische Union | Fiktive Blöcke |
| 2047 | Zersplitterte Welt | Fiktive Blöcke |

Die Szenarien sind fiktiv und stützen sich auf plausibles öffentliches Wissen, nicht auf reale Kriegspläne. Arsenalgrößen sind gerundete öffentliche Schätzungen (FAS 2025). Die beiden historischen Alternativen folgen einem realen Moment, dem U-Boot B-59 am 27. Oktober 1962 und Stanislaw Petrows Fehlalarm am 26. September 1983, in dem eine Entscheidung anders fällt; sie verwenden die Waffen ihres Jahres, nennen ihre Quellen in den Untertiteln und sagen, was wirklich geschah. Ihre Opfer werden für die Bevölkerung ihres Jahres geschätzt: Die Menschen jeder Detonation werden mit der damaligen Bevölkerung ihres Landes im Verhältnis zur heutigen skaliert (Weltbank / UN World Population Prospects).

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

## Entscheidungsmodus

Modus B versetzt die Betrachtenden in die Lage einer Seite in einer Krise. In der Kopfleiste auf **Entscheidungsmodus** umschalten, eine Seite wählen und an jedem Entscheidungspunkt entscheiden, während die Simulation angehalten ist. Ziel ist zu zeigen, wie klein der Spielraum ist und wie viel jeder Schritt kostet, nicht zu gewinnen. Es gibt keine Punkte, keinen Sieger und keine Rangliste.

![Der Entscheidungsdialog in der Krise Fehlalarm](docs/screens/decision-dialog.png)

**Krisen und Seiten** (nur reale Staaten; der Filter Real / Gemischt gilt hier nicht):

| Krise | Seiten |
| --- | --- |
| Fehlalarm | Vereinigte Staaten / Russland |
| Indien–Pakistan | Indien / Pakistan |
| Taiwanstraße | Vereinigte Staaten / China |
| NATO–Russland | NATO (Vereinigte Staaten) / Russland |

**Eskalationsleiter.** Überall gelten dieselben sechs Stufen: Abwarten, Alarmstufe erhöhen, Demonstration, begrenzter Schlag (ein bis drei militärische Orte nach Ihrer Wahl), erweiterter Schlag (viele militärische Orte) und voller Schlag. Welche Stufen angeboten werden, hängt von der Alarmstufe (DEFCON), davon, ob die eigene Seite getroffen wurde, und von den verbleibenden Sprengköpfen ab. Der volle Schlag folgt dem Skriptplan des passenden Szenarios aus Modus A, zeitlich gerafft, ohne dessen Warnschuss, und trifft auch Städte; Städte wählen Sie nie selbst. Vor der Bestätigung nennt der Dialog, wie viele Städte getroffen werden, und eine Schätzung der Todesopfer.

**Zeitlimit.** Jede Entscheidung hat einen Countdown (45 bis 90 Sekunden). Läuft er ab, gilt standardmäßig „Abwarten“; der Dialog weist vorher darauf hin. Der Zähler pausiert, solange der Browser-Tab verborgen ist. **Kein Zeitlimit** schaltet den Countdown aus.

![Zielauswahl mit Vorschau der Wirkungsradien und geschätzter Todesopfer](docs/screens/decision-targets.png)

Für einen begrenzten Schlag klicken Sie markierte militärische Orte auf der Karte an, wählen je Ziel Waffe, Sprengkraft und Detonationsart und sehen vor der Bestätigung Wirkungsringe und eine Schätzung für eine einzelne Detonation. Der Gegner folgt einfachen, illustrativen Doktrinregeln mit Seed-Zufall; dieselbe Krise, Seite und Entscheidungsfolge ergibt immer denselben Ablauf. Es ist keine Vorhersage.

**Auswertung.** Am Ende listet das Auswertungsfenster jeden Entscheidungspunkt, Ihre Wahl und die darauf folgende Antwort, die Endzahlen und eine spulbare Zeitleiste des ganzen Ablaufs. Es vergleicht das Ergebnis mit einem Verlauf, bei dem an jedem Entscheidungspunkt abgewartet wird (ein Textvergleich, keine Bewertung), und verlinkt auf das passende geskriptete Szenario.

![Das Auswertungsfenster am Ende einer Krise](docs/screens/decision-review.png)

![Ein kurzer Durchlauf des Entscheidungsmodus](docs/screens/decision_playthrough.gif)

**Bedienung im Entscheidungsmodus**

| Eingabe | Wirkung |
| --- | --- |
| Modusumschalter (Kopfleiste) | Wiedergabe / Entscheidungsmodus |
| Krisenfenster | Krise, Seite und optional *Kein Zeitlimit* wählen; *Diese Krise beenden*, solange ein Ablauf läuft |
| Entscheidungsdialog | Stufe wählen; `Bestätigen` oder `Zurück` |
| Markierte Orte auf der Karte | Anklicken, um ein Ziel hinzuzufügen oder zu entfernen (höchstens drei) |
| Auswertungsfenster | Zeitleiste spulen, geskriptetes Szenario ansehen, die Krise erneut durchlaufen oder zu den Krisen zurück |
| `Esc` | Eingangshinweis schließen |

## Globus-Ansicht

Der Umschalter Karte / Globus oben links auf der Karte zeigt dieselbe Simulation auf einem 3D-Globus, in beiden Modi. Entfernungen und Großkreisrouten erscheinen unverzerrt, ballistische Raketen fliegen auf Bögen über der Oberfläche (die Höhen sind veranschaulichend). Die Wahl wird gespeichert.

![NATO–Russland auf dem Globus: Raketen überqueren die Arktis in Richtung Nordamerika](docs/screens/globe.png)

## Verändern und teilen

**Szenario verändern** im linken Bereich fragt „was wäre, wenn“ zum geladenen Szenario: wie viel vom Plan jeder Seite gestartet wird (nichts bis alles), die Sprengkraft jedes Sprengkopfs (25–200 %), die Detonationshöhe (Luft- oder Bodendetonation für alle) und der Wind, der den Fallout trägt. Ziele, Flugbahnen und Zeitablauf bleiben die des Szenarios: Der Editor skaliert und verändert die Angriffe des Szenarios, er wählt nie Ziele aus. Eine veränderte Version weist im Bereich und im Ereignisprotokoll darauf hin; ihre Einblendungen beschreiben weiterhin das ursprüngliche Szenario.

Solange eine veränderte Version zu sehen ist, stellt **Verglichen mit dem Original** im rechten Bereich ihre Zähler denen des Originals zum selben Zeitpunkt gegenüber (Detonationen, Sprengkraft, Tote, Verletzte, Betroffene, mit dem Unterschied) und nennt die Toten bis zum Ende für beide. Das Original wird mit demselben Modell in einem zweiten Worker berechnet.

**Teilen** in der oberen Leiste kopiert einen Link auf das Gezeigte. In der Wiedergabe enthält er das Szenario, den Zeitpunkt und etwaige Änderungen; im Entscheidungsmodus die Krise, die Seite und alle bisherigen Entscheidungen. Beim Öffnen wird derselbe Ablauf erneut gespielt (gleiche Entscheidungen ergeben immer denselben Ablauf), bis zum nächsten Entscheidungspunkt oder bis zur Auswertung eines beendeten Durchlaufs. Der Zustand steht im Fragment des Links (nach `#`) und wird an keinen Server gesendet.

**Bericht** in der oberen Leiste druckt einen Bericht über das Gezeigte: das Szenario (oder die Krise und Ihre Entscheidungen), den Zeitpunkt, etwaige Änderungen, die Zähler, die Schätzungen der globalen Folgen mit ihren Spannen, eine Zusammenfassung der Methodik, die Quellen und einen Link, der den Ablauf wieder öffnet. Der Druckdialog des Browsers kann ihn als PDF speichern, für Unterricht oder Diskussion. Der Bericht entsteht in der Seite; nichts wird irgendwohin gesendet.

Der Editor kann außerdem annehmen, dass die meisten Menschen Schutz vor Fallout suchen (Keller, etwa zehnmal weniger Dosis). Die Karte zeigt die als verbrannt angenommenen Flächen (Brandflächen, als Ebene), und unter den Zählern steht eine Schätzung weiterer Fallout-Toter an den Tagen 3–14, außerhalb der Zähler.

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

`npm run data` lädt ca. 480 MB herunter und schreibt ca. 65 MB gzip-komprimierte 5°-Bevölkerungskacheln nach `public/data/` (per gitignore ausgeschlossen). Benötigt wird das System-Programm `unzip`. Weitere Befehle: `npm test` (Vitest), `npm run build` (Typprüfung und Produktions-Build), `npm run benchmark` (das Modell im Vergleich mit veröffentlichten Studien, auf dem echten Bevölkerungsraster; braucht `npm run data`), `npm run e2e` (Playwright-End-to-End-Tests in Chromium; einmalig `npx playwright install chromium`; sie liefern kleine Ersatzdaten und laufen daher ohne `npm run data`). GitHub Actions führt bei jedem Push auf `main` und jedem Pull Request die Unit-Tests, den Build und die End-to-End-Tests aus.

Die App läuft vollständig im Browser: ohne Backend und ohne Anfragen außerhalb des eigenen Ursprungs. Schriften sind eingebunden.

Veröffentlichung: Die Bevölkerungsdaten sind nicht in git, deshalb wird die Seite lokal gebaut und fertig hochgeladen: `vercel build --prod`, danach `vercel deploy --prebuilt --prod`. `vercel.json` setzt die Cache-Header und schaltet Deployments bei git push ab (diese Builds hätten keine Bevölkerungsdaten).

## Methodik in Kürze

Der vollständige Text steht in der App (Methodik). Kurz gefasst:

- **Druckwelle, Hitze, Strahlung:** Die Reichweiten skalieren aus 1-kt-Referenzwerten mit der dritten Wurzel der Sprengkraft (Glasstone & Dolan, *The Effects of Nuclear Weapons*, 1977), getrennt für Luft- und Bodendetonationen.
- **Opfer:** Jede Bevölkerungszelle von etwa 1 km wird anhand ihrer geodätischen Entfernung zu jeder Detonation bewertet, mit stetigen Dosis-Wirkungs-Kurven nach OTA, *The Effects of Nuclear War* (1979). Überlebenswahrscheinlichkeiten werden je Zelle multipliziert, niemand wird doppelt gezählt.
- **Fallout:** ein bewusst vereinfachtes Modell aus verschachtelten elliptischen Zonen (tödlich, schwer, leicht) bei einem einheitlichen Wind, nur für Bodendetonationen und über 48 Stunden verfolgt. Es ist keine WSEG-10- oder HPAC-Rechnung.
- **Neben den Zählern geschätzt, nie darin:** Fallout-Tote an den Tagen 3–14; die als verbrannt angenommenen Flächen; globale Folgen (Ruß, Abkühlung, Nahrungskalorien und vom Hunger Bedrohte nach Xia et al. 2022, auf die Weltbevölkerung im Jahr des Szenarios umgerechnet); und **Gesundheitsversorgung und Gebäude**: die Menschen in der schweren (ab 5 psi) und mittleren (2–5 psi) Schadenszone, zerstörte oder unbrauchbare Krankenhausbetten, Ärzte unter den Opfern und Verletzte je verbliebenem Krankenhausbett in den am stärksten getroffenen Ländern, nach Landesdurchschnitten (Weltbank).
- **Historische Bevölkerung:** Das Bevölkerungsraster zeigt 2025; die Szenarien von 1962 und 1983 skalieren die Menschen jeder Detonation mit der damaligen Bevölkerung ihres Landes (Weltbank / UN World Population Prospects, heutige Grenzen).
- **Vergleich mit veröffentlichten Studien:** Das Methodik-Fenster enthält eine Tabelle, die das Modell neben OTA 1979 (Detroit, Leningrad, Wirkungsradien), Toon et al. 2007 und 2019, Plan A aus Princeton und Xia et al. 2022 stellt. Das Szenario Indien–Pakistan ergibt zum Beispiel etwa 57 Millionen unmittelbare Tote, innerhalb der 50–125 Millionen von Toon et al. 2019, und der 5-psi-Radius von 1 Mt beträgt 6,7 km gegenüber 7,0 km beim OTA. `npm run benchmark` berechnet die Zahlen neu, die das Bevölkerungsraster brauchen, und schlägt fehl, wenn eine mehr als das 2,5-Fache vom veröffentlichten Wert abweicht.
- **Nicht modelliert:** der Zusammenbruch von Infrastruktur und Versorgung (Strom, Wasser, Treibstoff, Transport) und die Toten, die er später forderte, Spätkrebs, elektromagnetischer Puls und Evakuierung. Zivilschutz ist auf eine Option reduziert, den Schutz vor Fallout.
- **Determinismus:** Dasselbe Szenario zum selben Zeitpunkt zeigt immer denselben Zustand, ob per Wiedergabe oder Spulen erreicht. Jeder Sprengkopf wird gezeichnet und gezählt.

## Fahrplan

1. Modus A: filmische Wiedergabe (umgesetzt)
2. Modus B: Entscheidungsmodus (Krisen, Auswahl militärischer Ziele, regelbasierter Gegner, Auswertung) (umgesetzt)
3. 3D-Globus-Ansicht (umgesetzt)
4. Szenario-Editor und teilbare Links (umgesetzt)

## Daten und Quellen

- Natural Earth: gemeinfrei.
- GHSL GHS-POP R2023A (Epoche 2025, 30 Bogensekunden), Europäische Kommission, Gemeinsame Forschungsstelle (JRC): CC BY 4.0. Für diese Anwendung zu Kacheln aufbereitet.
- Arsenalgrößen: gerundete öffentliche Schätzungen (Federation of American Scientists, Status of World Nuclear Forces, 2025).
- Wirkungsmodelle: Glasstone & Dolan 1977; OTA 1979.
- Bevölkerung nach Jahren, Krankenhausbetten und Ärzte: Weltbank, World Development Indicators (CC BY 4.0), in `src/data/countryStats.ts` (`npm run country-stats` erzeugt die Datei neu).

## Mitwirken

Bitte den [Verhaltenskodex](CODE_OF_CONDUCT.md) lesen.

## Lizenz

[MIT](LICENSE)
