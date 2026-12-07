# Atomháború-szimuláció

[English](README.md) · [Deutsch](README.de.md) · **Magyar**

> Filmszerű, adatvezérelt atomháború-szimuláció a böngészőben: fiktív, de valósághű forgatókönyvek részletes világtérképen, valós népességadatokkal és fizikai alapú lökéshullám-, hő-, sugárzás- és radioaktívhullás-hatásokkal.

![A globális csapásváltás forgatókönyv három órával a kezdet után: rakétapályák, detonációk, élő számlálók és eseménynapló](docs/screens/global-exchange-peak.png)

**Állapot:** az A mód (forgatókönyvezett lejátszás) elkészült: hét forgatókönyv, a teljes felület három nyelven, a módszertani ablak és opcionális hang. A B mód és a 3D-s földgömb tervben van (lásd az [ütemtervet](#ütemterv)). Háttér: a [tervdokumentum](docs/superpowers/specs/2026-12-06-atomic-war-simulation-design.md) és a [megvalósítási terv](docs/superpowers/plans/2026-12-06-atomic-war-simulation.md) (angol).

**Kulcsszavak:** atomháború · szimuláció · nukleáris hatások · adatvizualizáció · világtérkép · deck.gl · WebGL · térinformatika · népességadatok · GHSL · Natural Earth · TypeScript · Vite · i18n

## Mi ez?

Sötét, irányítóközpont-hangulatú felület egy részletes világtérkép körül. Kiválasztasz egy forgatókönyvet, és egy idővonalon követed, amely megállítható, gyorsítható (1×–600×) és tekerhető. Közben láthatók a rakétapályák, a detonációk, a táguló hatásgyűrűk és a sodródó radioaktív csóvák. Élő számlálók mutatják a detonációk és a megatonnák számát, a halottakat, a sebesülteket és az érintett lakosságot.

![Az India–Pakisztán forgatókönyv lejátszás közben](docs/screens/india_pakistan_playback.gif)

Ez **modellbecslések** oktatási célú megjelenítése. **Nem előrejelzés**, és nem célpontválasztó eszköz. A hangvétele szándékosan komor.

## Forgatókönyvek

A lista a **Csak valós** és a **Vegyes** nézet között váltható. A váltás nem zárja be a futó forgatókönyvet.

| Év | Forgatókönyv | Típus |
| --- | --- | --- |
| 2026 | Téves riasztás | Valós államok |
| 2027 | India–Pakisztán (induláskor ez töltődik be) | Valós államok |
| 2028 | NATO–Oroszország | Valós államok |
| 2029 | Globális csapásváltás | Valós államok |
| 2030 | Tajvani-szoros | Valós államok |
| 2040 | Északi Paktum kontra Eurázsiai Unió | Kitalált tömbök |
| 2047 | Töredezett világ | Kitalált tömbök |

A forgatókönyvek kitaláltak, hihető nyilvános ismeretekre épülnek, nem valós háborús tervekre. Az arzenálméretek kerekített nyilvános becslések (FAS 2025).

## Vezérlés

| Bemenet | Hatás |
| --- | --- |
| `Szóköz` | Lejátszás / szünet |
| `←` / `→` | Tekerés ±1 perccel (`Shift`: ±10 perc) |
| `N` | Ugrás a következő esemény elé |
| Sebességgombok | 1×, 10×, 60×, 600× |
| Idővonal | Kattintással vagy húzással tekerhető |
| Kattintás egy detonációra | Részletek: fél, hordozó, robbanóerő, robbanás módja, idő, hatássugarak és áldozatok |
| Rétegek panel | Pályák, hatásgyűrűk, radioaktív csapadék, városnevek és népsűrűség ki- és bekapcsolása |
| Felső sáv | Nyelv (EN / DE / HU), minőség (Normál / Magas), hang (alapból ki), módszertan |

## Képernyőképek

| | |
| --- | --- |
| ![Lahore közelről](docs/screens/ip-lahore-zoom.png) | ![Radioaktív csóvák regionális léptékben](docs/screens/ip-fallout-regional.png) |
| ![Az India–Pakisztán forgatókönyv záró statisztikája](docs/screens/ip-final-stats.png) | ![Tajvani-szoros](docs/screens/taiwan-strait.png) |
| ![Töredezett világ, 2047](docs/screens/fractured-world-2047.png) | ![Módszertani ablak](docs/screens/methodology.png) |

## Indítás

```bash
npm install
npm run data   # letölti és előfeldolgozza a Natural Earth- és a GHSL-népességadatokat (nagy méretű, egyszeri)
npm run dev
```

Az `npm run data` kb. 480 MB-ot tölt le, és kb. 65 MB gzip-elt, 5°-os népességcsempét ír a `public/data/` mappába (gitignore-olt). A rendszer `unzip` programját igényli. További parancsok: `npm test` (Vitest), `npm run build` (típusellenőrzés és éles build).

Az alkalmazás teljesen a böngészőben fut: backend nélkül, és futás közben a saját forrásán kívülre nem küld kérést. A betűtípusok be vannak építve.

## A módszertan röviden

A teljes szöveg az alkalmazásban olvasható (Módszertan). Röviden:

- **Lökéshullám, hő, sugárzás:** a hatótávok az 1 kt-s referenciaértékekből a robbanóerő köbgyökével skálázódnak (Glasstone & Dolan, *The Effects of Nuclear Weapons*, 1977), a légi és a felszíni robbanásra külön görbékkel.
- **Áldozatok:** minden kb. 1 km-es népességcellát a geodéziai távolsága alapján értékelünk minden detonációhoz, az OTA *The Effects of Nuclear War* (1979) tanulmányából származtatott folytonos dózis–hatás görbékkel. A túlélési valószínűségek cellánként szorzódnak, így senki sem számít kétszer.
- **Radioaktív csapadék:** szándékosan egyszerűsített modell: egymásba ágyazott elliptikus sávok (halálos, súlyos, enyhe) egyetlen egyenletes szélben, csak felszíni robbanásra, 48 órán át követve. Nem WSEG-10- vagy HPAC-számítás.
- **Nem modellezett:** tüzek és tűzviharok, az infrastruktúra összeomlása, késői daganatos betegségek, elektromágneses impulzus, kitelepítés és polgári védelem, valamint az éghajlati hatások, például a nukleáris tél és az éhínség. Nyilvános tanulmányok szerint ezek jóval több embert érinthetnek, mint a közvetlen hatások; a számlálók nem tartalmaznak rájuk számot.
- **Determinizmus:** ugyanaz a forgatókönyv ugyanabban az időpontban mindig ugyanazt az állapotot mutatja, akár lejátszással, akár tekeréssel jutunk oda. Minden robbanófejet megrajzol és megszámol a program.

## Ütemterv

1. A mód: filmszerű lejátszás (kész)
2. B mód: interaktív parancsnoki mód (célpontválasztás, szabályalapú ellenfél)
3. 3D-s földgömb nézet
4. Forgatókönyv-szerkesztő és megosztható hivatkozások

## Adatok és források

- Natural Earth: közkincs.
- GHSL GHS-POP R2023A (2025-ös időszak, 30 ívmásodperc), Európai Bizottság, Közös Kutatóközpont (JRC): CC BY 4.0. Az alkalmazás számára csempékké dolgozva.
- Arzenálméretek: kerekített nyilvános becslések (Federation of American Scientists, Status of World Nuclear Forces, 2025).
- Hatásmodellek: Glasstone & Dolan 1977; OTA 1979.

## Közreműködés

Kérjük, olvasd el a [magatartási kódexet](CODE_OF_CONDUCT.md).

## Licenc

[MIT](LICENSE)
