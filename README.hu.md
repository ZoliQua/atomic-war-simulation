# Atomháború-szimuláció

[English](README.md) · [Deutsch](README.de.md) · **Magyar**

> Filmszerű, adatvezérelt atomháború-szimuláció a böngészőben: fiktív, de valósághű forgatókönyvek részletes világtérképen, valós népességadatokkal és fizikai alapú lökéshullám-, hő-, sugárzás- és radioaktívhullás-hatásokkal.

**Állapot:** a tervezés kész, a megvalósítás indul. Lásd a [tervdokumentumot](docs/superpowers/specs/2026-12-06-atomic-war-simulation-design.md) és a [megvalósítási tervet](docs/superpowers/plans/2026-12-06-atomic-war-simulation.md) (angol).

**Kulcsszavak:** atomháború · szimuláció · nukleáris hatások · adatvizualizáció · világtérkép · deck.gl · WebGL · térinformatika · népességadatok · GHSL · Natural Earth · TypeScript · Vite · i18n

## Mi ez?

Sötét, irányítóközpont-hangulatú felület egy részletes világtérkép körül. Kiválasztasz egy forgatókönyvet, és egy idővonalon követed, amely megállítható, gyorsítható (1×–600×) és tekerhető. Közben láthatók a rakétapályák, a detonációk, a táguló hatásgyűrűk és a sodródó radioaktív csóvák. Élő számlálók mutatják a detonációk és a megatonnák számát, a halottakat, a sebesülteket és az érintett lakosságot.

- **7 forgatókönyv:** 5 valós atomhatalmakkal, kitalált konfliktusokban (India–Pakisztán, NATO–Oroszország, téves riasztás, Tajvani-szoros, globális csapásváltás), és 2 kitalált hatalmi tömbökkel, elképzelt jövőben (2040, 2047). A lista a **Csak valós** és a **Vegyes** nézet között váltható.
- **Valós népességadatok:** GHSL GHS-POP, ~1 km-es felbontásban. Az áldozatok becslése cellánként történik, a geodéziai távolság és folytonos dózis–hatás görbék alapján.
- **Fizikai alapú hatótávok:** a túlnyomás, a hősugárzás és a kezdeti sugárzás a robbanóerővel és a robbanás módjával skálázódik (Glasstone & Dolan 1977). Az áldozati arányok az OTA 1979-es tanulmányán alapulnak.
- **Három nyelv:** angol (alapértelmezett), német, magyar.
- Teljesen a böngészőben fut, backend és futás közbeni külső kérések nélkül.

Ez **modellbecslések** oktatási célú megjelenítése: nem előrejelzés, és nem célpontválasztó eszköz. A hangvétele szándékosan komor.

## Indítás

```bash
npm install
npm run data   # letölti és előfeldolgozza a Natural Earth- és a GHSL-népességadatokat (nagy méretű, egyszeri)
npm run dev
```

## Ütemterv

1. A mód: filmszerű lejátszás (jelenleg)
2. B mód: interaktív parancsnoki mód (célpontválasztás, szabályalapú ellenfél)
3. 3D-s földgömb nézet

## Adatok és források

- Natural Earth: közkincs.
- GHSL GHS-POP R2023A (2025-ös időszak, 30 ívmásodperc), Európai Bizottság, Közös Kutatóközpont (JRC): CC BY 4.0. Az `npm run data` kb. 480 MB-ot tölt le, és kb. 65 MB gzip-elt 5°-os csempét ír a `public/data/pop/` mappába (gitignore-olt); a rendszer `unzip` programját igényli.
- Arzenálméretek: kerekített nyilvános becslések (Federation of American Scientists, 2025).

## Közreműködés

Kérjük, olvasd el a [magatartási kódexet](CODE_OF_CONDUCT.md).

## Licenc

[MIT](LICENSE)
