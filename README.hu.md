# Atomháború-szimuláció

[English](README.md) · [Deutsch](README.de.md) · **Magyar**

> Filmszerű, adatvezérelt atomháború-szimuláció a böngészőben: fiktív, de valósághű forgatókönyvek részletes világtérképen, valós népességadatokkal és fizikai alapú lökéshullám-, hő-, sugárzás- és radioaktívhullás-hatásokkal.

![A globális csapásváltás forgatókönyv három órával a kezdet után: rakétapályák, detonációk, élő számlálók és eseménynapló](docs/screens/global-exchange-peak.png)

**Állapot:** az A mód (forgatókönyvezett lejátszás) elkészült: kilenc forgatókönyv, a teljes felület három nyelven, a módszertani ablak és opcionális hang. A B mód (döntési mód, interaktív) is elkészült: négy válsághelyzet szabályalapú ellenféllel és egy áttekintés a végén. A 3D-s földgömb nézet is elkészült: a térkép fölötti Térkép / Földgömb kapcsolóval ugyanaz a szimuláció gömbön is látható, a ballisztikus rakéták a felszín fölötti íven repülnek. A forgatókönyvek módosíthatók (Forgatókönyv módosítása), és linkként megoszthatók. Telefonon és táblagépen (1200 px alatt) a térkép kitölti a képernyőt, a panelek az idővonal alatti sávból nyílnak meg fölötte. A Globális hatások rész becsüli a hosszú távú következményeket (korom a sztratoszférában, globális lehűlés, éhínség által fenyegetett emberek) alacsony, középső és magas értékkel, a tartomány okaival együtt, és a lehűlést vázlatos mintázatként a térképen is meg tudja mutatni. Háttér: a [tervdokumentum](docs/superpowers/specs/2026-12-06-atomic-war-simulation-design.md) és a [megvalósítási terv](docs/superpowers/plans/2026-12-06-atomic-war-simulation.md) (angol).

**Élőben:** [atomic-war-simulation.vercel.app](https://atomic-war-simulation.vercel.app)

**Kulcsszavak:** atomháború · szimuláció · nukleáris hatások · adatvizualizáció · világtérkép · deck.gl · WebGL · térinformatika · népességadatok · GHSL · Natural Earth · TypeScript · Vite · i18n

## Mi ez?

Sötét, irányítóközpont-hangulatú felület egy részletes világtérkép körül. Kiválasztasz egy forgatókönyvet, és egy idővonalon követed, amely megállítható, gyorsítható (1×–600×) és tekerhető. Közben láthatók a rakétapályák, a detonációk, a táguló hatásgyűrűk és a sodródó radioaktív csóvák. Élő számlálók mutatják a detonációk és a megatonnák számát, a halottakat, a sebesülteket és az érintett lakosságot.

![Az India–Pakisztán forgatókönyv lejátszás közben](docs/screens/india_pakistan_playback.gif)

Ez **modellbecslések** oktatási célú megjelenítése. **Nem előrejelzés**, és nem célpontválasztó eszköz. A hangvétele szándékosan komor.

## Forgatókönyvek

A lista a **Csak valós** és a **Vegyes** nézet között váltható. A váltás nem zárja be a futó forgatókönyvet.

| Év | Forgatókönyv | Típus |
| --- | --- | --- |
| 1962 | Kuba, 1962. október | Történelmi alternatíva |
| 1983 | Szerpuhov–15, 1983. szeptember | Történelmi alternatíva |
| 2026 | Téves riasztás | Valós államok |
| 2027 | India–Pakisztán (induláskor ez töltődik be) | Valós államok |
| 2028 | NATO–Oroszország | Valós államok |
| 2029 | Globális csapásváltás | Valós államok |
| 2030 | Tajvani-szoros | Valós államok |
| 2040 | Északi Paktum kontra Eurázsiai Unió | Kitalált tömbök |
| 2047 | Töredezett világ | Kitalált tömbök |

A forgatókönyvek kitaláltak, hihető nyilvános ismeretekre épülnek, nem valós háborús tervekre. Az arzenálméretek kerekített nyilvános becslések (FAS 2025). A két történelmi alternatíva egy valós pillanatot követ, a B-59 tengeralattjárót 1962. október 27-én és Sztanyiszlav Petrov téves riasztását 1983. szeptember 26-án, amelyben egy döntés másként dől el; az adott év fegyvereivel számolnak, a feliratokban megnevezik forrásaikat, és elmondják, mi történt a valóságban. Áldozataikat az adott év népességére becsüljük: minden robbanás érintettjeit az ország akkori és mai népességének arányával skálázzuk (Világbank / ENSZ World Population Prospects).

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

## Döntési mód

A B mód a nézőt egy válsághelyzet egyik felének helyzetébe állítja. A felső sávban válts **Döntési módra**, válassz oldalt, és minden döntési pontnál dönts, amíg a szimuláció áll. A cél annak megmutatása, mennyire kicsi a mozgástér, és mennyibe kerül minden lépés, nem a győzelem. Nincs pontszám, győztes vagy ranglista.

![A döntési ablak a téves riasztás válsághelyzetben](docs/screens/decision-dialog.png)

**Válsághelyzetek és oldalak** (csak valós államok; a Valós / Vegyes szűrő itt nem érvényes):

| Válsághelyzet | Oldalak |
| --- | --- |
| Téves riasztás | Egyesült Államok / Oroszország |
| India–Pakisztán | India / Pakisztán |
| Tajvani-szoros | Egyesült Államok / Kína |
| NATO–Oroszország | NATO (Egyesült Államok) / Oroszország |

**Eszkalációs létra.** Mindenhol ugyanaz a hat szint érvényes: várakozás, készültség emelése, figyelmeztető robbantás, korlátozott csapás (egy–három általad választott katonai helyszín), kiterjesztett csapás (katonai helyszínek széles köre) és teljes csapás. Hogy mely szintek érhetők el, azt a készültségi szint (DEFCON), az határozza meg, hogy az oldaladat érte-e már csapás, és hogy hány robbanófej maradt. A teljes csapás az A módú megfelelő forgatókönyv terve szerint zajlik, időben sűrítve, a figyelmeztető lövés nélkül, és városokat is ér; városokat soha nem te jelölsz ki. A megerősítés előtt az ablak kimondja, hány várost érint, és mennyi a becsült halottszám.

**Időkorlát.** Minden döntéshez tartozik egy visszaszámláló (45–90 másodperc). Ha lejár, az alapértelmezett lépés a várakozás, és az ablak ezt előre jelzi. A számláló megáll, amíg a böngészőlap rejtve van. A **Nincs időkorlát** beállítás kikapcsolja a visszaszámlálót.

![Célpontok választása a hatássugarak és a becsült halottak előnézetével](docs/screens/decision-targets.png)

Korlátozott csapásnál a térképen megjelölt katonai helyszínekre kattintasz, célpontonként fegyvert, robbanóerőt és robbanási módot választasz, és a megerősítés előtt látod a hatásgyűrűket és egy egyetlen robbanásra szóló becslést. Az ellenfél egyszerű, illusztratív doktrínaszabályokat követ magolt véletlennel; ugyanaz a válsághelyzet, oldal és döntéssor mindig ugyanazt a lefutást adja. Ez nem előrejelzés.

**Áttekintés.** A végén az áttekintő panel felsorolja az összes döntési pontot, a te választásodat és a rá adott választ, a végső számokat és a teljes lefutás tekerhető idővonalát. Összeveti az eredményt azzal az úttal, amikor minden döntési pontnál várakozol (szöveges összevetés, nem értékelés), és hivatkozik a megfelelő forgatókönyvezett szcenárióra.

![Az áttekintő panel egy válság végén](docs/screens/decision-review.png)

![A döntési mód rövid végigjátszása](docs/screens/decision_playthrough.gif)

**Vezérlés a döntési módban**

| Bemenet | Hatás |
| --- | --- |
| Módváltó (felső sáv) | Lejátszás / Döntési mód |
| Válsághelyzet-panel | Válsághelyzet, oldal és szükség esetén *Nincs időkorlát*; futó lefutás közben *A válság befejezése* |
| Döntési ablak | Szint választása; `Megerősítés` vagy `Vissza` |
| Megjelölt helyszínek a térképen | Kattintással célpont hozzáadása vagy eltávolítása (legfeljebb három) |
| Áttekintő panel | Az idővonal tekerése, a forgatókönyvezett szcenárió megnézése, a válság újrafuttatása vagy vissza a válsághelyzetekhez |
| `Esc` | A nyitó figyelmeztetés bezárása |

## Földgömb nézet

A térkép bal felső sarkában lévő Térkép / Földgömb kapcsolóval ugyanaz a szimuláció 3D-s földgömbön is látható, mindkét módban. A távolságok és a főkörön haladó útvonalak valós arányukban látszanak, a ballisztikus rakéták a felszín fölötti íven repülnek (a magasságok szemléltetők). A program megjegyzi a választást.

![NATO–Oroszország a földgömbön: a rakéták az Északi-sarkvidék fölött repülnek Észak-Amerika felé](docs/screens/globe.png)

## Módosítás és megosztás

A bal oldali panel **Forgatókönyv módosítása** része azt kérdezi a betöltött forgatókönyvről, hogy „mi lenne, ha”: mennyit indít a felek terveiből (semmit és mindent között), mekkora minden robbanófej robbanóereje (25–200 %), milyen a robbanási magasság (mindegyik légi vagy földfelszíni) és merre viszi a szél a radioaktív csapadékot. A célpontok, a röppályák és az időzítés a forgatókönyv sajátjai maradnak: a szerkesztő a forgatókönyv csapásait arányosítja és módosítja, célpontot sosem választ. A módosított változatot a panel és az eseménynapló is jelzi; a feliratai továbbra is az eredeti forgatókönyvet írják le.

Amíg módosított változat látható, a jobb oldali panel **Összevetés az eredetivel** része az idővonal ugyanazon pontján az eredeti számai mellé teszi a változatéit (robbanások, robbanóerő, halálos áldozatok, sebesültek, érintettek, a különbséggel), és mindkettőnél megadja a halálos áldozatokat a végéig. Az eredetit ugyanaz a modell számolja egy második workerben.

A felső sáv **Megosztás** gombja linket másol arra, ami látható. Lejátszásban ez a forgatókönyvet, az időpontot és a módosításokat tartalmazza; döntési módban a válsághelyzetet, az oldalt és az addigi összes döntést. Megnyitáskor ugyanaz a menet játszódik le újra (ugyanazok a döntések mindig ugyanazt a menetet adják) a következő döntési pontig, befejezett menetnél pedig az áttekintésig. Az állapot a link `#` utáni részében van, így semmi sem kerül szerverre.

A felső sáv **Jelentés** gombja jelentést nyomtat arról, ami a képernyőn látható: a forgatókönyvet (vagy a válsághelyzetet és a döntéseidet), az időpontot, a módosításokat, a számlálókat, a globális hatások becslését a tartományokkal, a módszertan összefoglalását, a forrásokat és egy linket, amely újra megnyitja a menetet. A böngésző nyomtatási ablaka PDF-be is mentheti, oktatáshoz vagy beszélgetéshez. A jelentés az oldalon belül készül, semmi nem kerül el sehova.

A szerkesztőben azt is feltételezheted, hogy a legtöbben óvóhelyre húzódnak a csapadék elől (pince, nagyjából tizedannyi dózis). A térkép rétegként mutatja a leégettnek feltételezett területeket (tűzterületek), a számlálók alatt pedig becslés áll a 3–14. nap további, csapadék okozta halálos áldozatairól, a számlálókon kívül.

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

Az `npm run data` kb. 480 MB-ot tölt le, és kb. 65 MB gzip-elt, 5°-os népességcsempét ír a `public/data/` mappába (gitignore-olt). A rendszer `unzip` programját igényli. További parancsok: `npm test` (Vitest), `npm run build` (típusellenőrzés és éles build), `npm run benchmark` (a modell összevetése publikált tanulmányokkal a valódi népességi rácson; `npm run data` kell hozzá), `npm run e2e` (Playwright végponttól végpontig tartó tesztek Chromiumban; egyszer kell `npx playwright install chromium`; kis helyettesítő adatokkal futnak, így `npm run data` nélkül is). A GitHub Actions minden `main`-re történő feltöltésnél és pull requestnél lefuttatja az egységteszteket, a buildet és a végponttól végpontig tartó teszteket.

Az alkalmazás teljesen a böngészőben fut: backend nélkül, és futás közben a saját forrásán kívülre nem küld kérést. A betűtípusok be vannak építve.

Közzététel: a népességadatok nincsenek a gitben, ezért az oldal helyben épül, és készen kerül fel: `vercel build --prod`, majd `vercel deploy --prebuilt --prod`. A `vercel.json` állítja be a gyorsítótár-fejléceket, és kikapcsolja a git pushra induló közzétételt (azokból hiányoznának a népességadatok).

## A módszertan röviden

A teljes szöveg az alkalmazásban olvasható (Módszertan). Röviden:

- **Lökéshullám, hő, sugárzás:** a hatótávok az 1 kt-s referenciaértékekből a robbanóerő köbgyökével skálázódnak (Glasstone & Dolan, *The Effects of Nuclear Weapons*, 1977), a légi és a felszíni robbanásra külön görbékkel.
- **Áldozatok:** minden kb. 1 km-es népességcellát a geodéziai távolsága alapján értékelünk minden detonációhoz, az OTA *The Effects of Nuclear War* (1979) tanulmányából származtatott folytonos dózis–hatás görbékkel. A túlélési valószínűségek cellánként szorzódnak, így senki sem számít kétszer.
- **Radioaktív csapadék:** szándékosan egyszerűsített modell: egymásba ágyazott elliptikus sávok (halálos, súlyos, enyhe) egyetlen egyenletes szélben, csak felszíni robbanásra, 48 órán át követve. Nem WSEG-10- vagy HPAC-számítás.
- **A számlálók mellett becsülve, sosem azokban:** a radioaktív csapadék halálos áldozatai a 3–14. napon; a leégettnek feltételezett területek; a globális hatások (korom, lehűlés, élelmiszer-kalóriák és az éhhaláltól fenyegetettek, Xia és mtsai 2022 alapján, a forgatókönyv évének világnépességére arányosítva); valamint az **Egészségügy és épületek**: a súlyos (5 psi felett) és a közepes (2–5 psi) rombolási zónában élők, az elpusztult vagy használhatatlan kórházi ágyak, az orvosok az áldozatok között és a sérültek egy megmaradt kórházi ágyra a leginkább sújtott országokban, országos átlagok alapján (Világbank).
- **Korabeli népesség:** a népességi rács 2025-öt mutatja; az 1962-es és az 1983-as forgatókönyv minden robbanás érintettjeit az ország akkori népességével skálázza (Világbank / ENSZ World Population Prospects, mai határok).
- **Összevetés publikált tanulmányokkal:** a Módszertan ablakban egy táblázat a modellt az OTA 1979 (Detroit, Leningrád, hatássugarak), Toon és mtsai 2007 és 2019, a princetoni Plan A és Xia és mtsai 2022 eredményei mellé teszi. Az India–Pakisztán forgatókönyv például kb. 57 millió közvetlen halottat ad, Toon és mtsai 2019 50–125 milliós tartományán belül, az 1 Mt-s robbanás 5 psi-s sugara pedig 6,7 km, az OTA 7,0 km-ével szemben. Az `npm run benchmark` újraszámolja a népességi rácsot igénylő számokat, és hibát jelez, ha bármelyik több mint 2,5-szeresen eltér a publikált értéktől.
- **Nem modellezett:** az infrastruktúra és az ellátás (áram, víz, üzemanyag, szállítás) összeomlása és az általa később okozott halálesetek, a késői daganatos betegségek, az elektromágneses impulzus és a kitelepítés. A polgári védelmet egyetlen lehetőség képviseli: a csapadék elleni óvóhely.
- **Determinizmus:** ugyanaz a forgatókönyv ugyanabban az időpontban mindig ugyanazt az állapotot mutatja, akár lejátszással, akár tekeréssel jutunk oda. Minden robbanófejet megrajzol és megszámol a program.

## Ütemterv

1. A mód: filmszerű lejátszás (kész)
2. B mód: döntési mód (válsághelyzetek, katonai célpontok választása, szabályalapú ellenfél, áttekintés) (kész)
3. 3D-s földgömb nézet (kész)
4. Forgatókönyv-szerkesztő és megosztható linkek (kész)

## Adatok és források

- Natural Earth: közkincs.
- GHSL GHS-POP R2023A (2025-ös időszak, 30 ívmásodperc), Európai Bizottság, Közös Kutatóközpont (JRC): CC BY 4.0. Az alkalmazás számára csempékké dolgozva.
- Arzenálméretek: kerekített nyilvános becslések (Federation of American Scientists, Status of World Nuclear Forces, 2025).
- Hatásmodellek: Glasstone & Dolan 1977; OTA 1979.
- Népesség évenként, kórházi ágyak és orvosok: Világbank, World Development Indicators (CC BY 4.0), a `src/data/countryStats.ts` fájlban (az `npm run country-stats` újraépíti).

## Közreműködés

Kérjük, olvasd el a [magatartási kódexet](CODE_OF_CONDUCT.md).

## Licenc

[MIT](LICENSE)
