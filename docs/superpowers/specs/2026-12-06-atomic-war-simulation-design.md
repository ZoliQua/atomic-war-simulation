# Atomháború-szimuláció – tervdokumentum

Dátum: 2026-12-06 · Állapot: jóváhagyva (2026-12-06)

## 1. Szándék és a „miért”

A felhasználó a Netflix *Trinity* sorozatában látott egy atomháború-szimulációt, és ehhez hasonló élményt szeretne: böngészőben futó, **magas grafikai értékű**, filmszerűen animált szimulációt, amelyben **részletes világtérképen** több forgatókönyvet lehet végignézni. A felület hangulata: **hadműveleti irányítóközpont**. A forgatókönyvek fiktívek, de **valósághűek** (nyilvános arzenáladatok, fizikai hatásmodellek, népességadatok).

A sorozat hangulata ihletet ad, de a vizuális terv és a forgatókönyvek **eredetiek** – nem másoljuk a sorozat konkrét képi világát.

## 2. Célok

1. **Filmszerű lejátszás (A mód, v1):** forgatókönyv kiválasztása → idővonalon lejátszott, rendezett animáció; play/pause, gyorsítás, visszatekerés (scrub).
2. **Részletes, sötét, egyedi stílusú világtérkép**, városszintig nagyítható, internet nélkül működik (helyi adatok).
3. **Valósághű számok:** detonációk, összes megatonna, becsült halottak/sebesültek, érintett lakosság – élőben számolva.
4. **Látványos animáció:** izzó rakétaívek csóvával, felvillanó detonáció, táguló hatásgyűrűk, sodródó radioaktív csóva, finom képernyőrázkódás/fényvillanás.
5. **Forgatókönyv-szűrő:** a választóban lehet váltani **„Csak valós”** és **„Vegyes”** (valós + fiktív tömbös) nézet között.
6. Az architektúra készüljön fel a **B módra (interaktív parancsnoki mód)** és a **3D földgömbre** – ezek nem v1, de ne kelljen hozzájuk újraírni a motort.

## 3. Nem célok (v1)

- Interaktív célpontkijelölés / MI-ellenfél (B mód) – későbbi fázis.
- 3D földgömb – későbbi fázis.
- Mobil/érintőképernyős optimalizálás (asztali böngésző az elsődleges, min. 1280×720).
- Backend, felhasználói fiókok, többjátékos mód.
- Katonailag pontos célpontlisták vagy titkos haditervek.

## 4. Anti-célok (ha ezek történnek, kudarc akkor is, ha „működik”)

- Akadozó animáció egy nagy csapásváltás közben (cél: 60 fps modern laptopon, ~3000 egyidejű animált objektum mellett).
- Olcsó, „sablonos dashboard” kinézet – a látvány a lényeg.
- Dicsőítő, játékos hangvétel – a hangvétel komor, dokumentarista; a számok emberi következményeket jelentenek.
- Valótlan pontosság látszata: a felület jelezze, hogy becslésekről, modellekről van szó (indító képernyő + „Módszertan” panel).

## 5. Korlátok

- Tisztán kliensoldali statikus webalkalmazás; `npm run dev`-vel helyben fut, később statikusan telepíthető.
- Csak nyílt licencű adatok (pl. Natural Earth – közkincs; népességrács CC BY vagy hasonló).
- **Háromnyelvű** (felhasználói kérés): **angol (alapértelmezett), német, magyar**. Minden felhasználói szöveg – felület, forgatókönyv-leírások, narratív feliratok, eseménynapló, Módszertan, figyelmeztetés – mindhárom nyelven; nyelvváltó a felső sávban, a választás megmarad (localStorage), első indításnál angol. A dokumentáció (README) is háromnyelvű. Számok és dátumok a nyelvnek megfelelő formátumban (Intl). Hiányzó fordítás = teszthiba.

## 6. Megközelítések

| # | Megközelítés | Előny | Hátrány | Döntés |
|---|---|---|---|---|
| 1 | **Lapos térkép GPU-gyorsítással** (deck.gl, helyi vektoradat) | legrészletesebb, városszintig nagyítható; több ezer animált elem simán; B mód könnyen ráépül | kicsit kevésbé „mozis”, mint egy egyedi 3D motor | **Választva** |
| 2 | Egyedi 3D földgömb (Three.js, éjszakai fények, légkör, bloom) | leglátványosabb | városszintű részletesség nehéz, sok egyedi munka | **Későbbi fázis** |
| 3 | SVG/D3 térkép | egyszerű | több száz egyidejű animációnál akad | Elvetve |

## 7. Amit a felhasználó eldöntött

- **A mód (filmszerű lejátszás) először**, B mód (interaktív) később – a végcél mindkettő.
- **1-es technikai út** (lapos GPU-térkép); a 3D földgömb a későbbi tervben szerepeljen.
- **Vegyes forgatókönyvek:** valós atomhatalmak kitalált konfliktusban **és** kitalált tömbök elképzelt jövőben.
- **Váltható szűrő:** „Csak valós” / „Vegyes”.

## 8. A terv

### 8.1 Technológia (saját döntés)
- **Vite + TypeScript**, keretrendszer nélküli vagy könnyű UI (pl. Preact/Lit – a buildelő dönti el), mert a teljesítménykritikus rész a térképvászon.
- **deck.gl** (MapView, később GlobeView) rajzol mindent: az alaptérképet helyi, egyszerűsített GeoJSON-ból, a feliratokat (TextLayer, nincs szükség betűkészlet-szerverre), és a GPU-s animációt (pályák csóvával, detonációs gyűrűk, csóva-poligonok, népsűrűség). *Pontosítás a tervezéskor:* a MapLibre kimarad, mert helyi adatból nem kell csempeszolgáltató, a feliratokhoz glyph-szerver kellene, és a deck.gl-only felépítés egyszerűbben vihető át a földgömb nézetre.
- Ragyogás: additív keverés + egyedi shader/sprite-ok (bloom-hatás); opcionális vékony scanline/zaj overlay.

### 8.2 Térképadat
- Natural Earth **10m** országhatárok, partvonalak, tavak, folyók, **városi beépített területek (urban areas poligonok)**, főbb utak, lakott helyek (~7000 város népességgel); kisebb nagyításnál 50m/110m (LOD).
- **„Városszint” jelentése v1-ben** (*saját döntés*): nagyvárosi térség léptéke (~1:500 000) – látszik a beépített terület foltja, főutak, városnevek, és erre rajzolódnak a hatásgyűrűk. Utcaszintű OSM-csempék (PMTiles, több száz MB+) **nem** v1; későbbi opció. Így a teljes letöltés néhány tíz MB alatt marad.
- **Valós, nagy felbontású népességrács** (felhasználói kérés: „a népességadatok valós szinten legyenek”): **GHSL GHS-POP** (Európai Bizottság JRC, CC BY 4.0), **30 ívmásodperces (~1 km) WGS84** változat, legfrissebb elérhető korszak (2025 vagy 2030-as becslés). Előfeldolgozva **5°×5°-os csempékre** (Float32 → kvantált Uint16/Uint32 + gzip), csak a lakott csempék; a kliens **igény szerint** tölti be a detonációk környezetének csempéit. Várható méret: néhány tíz–~150 MB statikus adat, ami elfogadható (nagyvárosi lépték marad a térképen).
- Áttekintő réteghez egy durvább (2,5′ ~5 km) aggregált változat is készül a „népsűrűség” rétegkapcsolóhoz.
- Előfeldolgozó szkriptek a repóban (`scripts/`), a generált adat `public/data/` alatt.

### 8.3 Szimulációs motor
- **Determinisztikus, időből számolt állapot:** `state = f(scenario, t)`. Ettől lesz szabadon tekerhető az idővonal, és a B mód is ugyanerre épül (ott a felhasználó/MI generál eseményeket ugyanabba az idővonalba).
- **Forgatókönyv-formátum** (TypeScript/JSON adat):
  - meta: cím, leírás, év, típus (`real` | `fictional`), becsült hossz
  - szereplők: név, szín, tömb, arzenál (robbanófej-típusok, hordozók: ICBM, SLBM, bombázó, robotrepülőgép, taktikai)
  - fiktív tömböknél: mely valós országok tartoznak hozzájuk (térképi színezéshez)
  - események az idővonalon: riasztási szint váltása (DEFCON), indítás (honnan, hova, fej, hordozó, robbanás módja: légi/földi), narratív felirat, kamera-utasítás (ráközelítés térségre)
- **Szalvók / procedurális generálás** (*saját döntés*): a forgatókönyvben egy esemény lehet egyetlen indítás **vagy egy szalvó** (pl. „120 robbanófej, bázis X-ről, célcsoport Y-ra, 4 perc alatt elosztva”), amit a motor rögzített véletlenmaggal (determinisztikusan) egyedi robbanófejekre bont. **Minden robbanófej megjelenik és beszámít** – a térkép és a számlálók mindig egyeznek. A legnagyobb forgatókönyv is ~4000 robbanófej körül marad, ami a teljesítménycélon belül van (egyszerre repülő objektumok száma ennél jóval kisebb).
- **Repülési idők és pályák:** ICBM ~25–35 perc, SLBM ~10–15 perc, bombázó órák, robotrepülőgép órák; nagykörív magassági profillal (2D-ben az ív „emelkedése” vizuálisan jelezve).
- **Hatásmodell** (nyilvános, Glasstone & Dolan-féle skálázás, köbgyökös skálázás a robbanóerővel, hősugárzásnál ~Y^0.41):
  - tűzgömb, 20 psi és 5 psi túlnyomás, 3. fokú égés sugara, 500 rem kezdeti sugárzás
  - légi vs. földi robbanás különbsége
  - **radioaktív csóva:** egyszerűsített elnyújtott ellipszis, a földrajzi szélességhez tartozó uralkodó széliránnyal, órák alatt animálva kiterjedve; csak földi robbanásnál jelentős
  - **a csóva beszámít a számokba** (*saját döntés*): 3 dózissáv (halálos / súlyos / enyhe), a csóva terjedésével arányosan, órák alatt fokozatosan növelve a halottak és az érintettek számát. Egyszerűsített modell, nem időfüggő dózisintegrál – a Módszertan panel ezt jelzi.
- **Pontos hatótáv-modell** (felhasználói kérés): a sugarak a robbanóerőből és a **robbanási magasságból** számolódnak (Glasstone & Dolan 1977 túlnyomás–távolság görbék optimális légirobbanási magasságra és földi robbanásra, Brode-féle illesztések; hősugárzás légköri átlátszósággal), nem egyetlen konstans szorzóval. Referenciaértékekkel egységtesztelve (pl. 1 Mt légi, 5 psi ≈ 7,0–7,5 km; 15 kt földi Hirosima-szerű értékek).
- **Áldozatbecslés cellapontosan** (felhasználói kérés): minden ~1 km-es népességcellára kiszámoljuk a detonáció(k)tól mért **geodéziai (haversine) távolságot**, a cella **valós területét** (szélességfüggő, cos φ), és a cellában ható **legsúlyosabb túlnyomás / hő / sugárzás** alapján a halálozási és sérülési valószínűséget **folytonos, távolságfüggő** görbével (lognormális dózis–hatás, nem lépcsős gyűrűk). Több detonáció hatása cellánként összegződik (túlélési valószínűségek szorzata), így nincs dupla számolás. A már elhunyt lakosság a későbbi csapásoknál nem számít újra.
- A számítás Web Workerben fut, detonációnként egyszer (gyorsítótárazva), így a tekerés közben nem akad a felület.
- **Utóhatás-összegzés** a végén: becsült korom a sztratoszférában, nukleáris tél kockázata szövegesen, a nyilvános tanulmányokra hivatkozva.

### 8.4 Forgatókönyvek (v1, legalább 6)
Valós („Csak valós” szűrőben is látszik):
1. **India–Pakisztán regionális háború** – ~250 robbanófej, városi célpontok.
2. **NATO–Oroszország eszkaláció** – európai hagyományos konfliktusból taktikai, majd stratégiai csapásváltás.
3. **Téves riasztás** – hibás korai előrejelzésből kirobbanó, gyorsan eszkalálódó csapásváltás.
4. **USA–Kína: Tajvani-szoros** – csendes-óceáni bázisok, majd kontinentális csapások.
5. **Teljes globális csapásváltás** – minden atomhatalom.

Fiktív (csak „Vegyes” szűrőben):
6. **2040 – Északi Paktum vs. Eurázsiai Unió** – átrendeződött tömbök, saját színezett határokkal.
7. **2047 – Töredezett világ** – új atomhatalmak, többpólusú, kaotikus eszkaláció.

Az arzenálszámok nyilvános becsléseken alapulnak (FAS / SIPRI nagyságrendek, kerekítve); a fiktív tömböknél kitalált, de hihető számok.

### 8.5 Felület (irányítóközpont)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ ◉ SZIMULÁCIÓ: NATO–OROSZORSZÁG  UTC 03:41:07 T+00:47:12 DEFCON 1 [EN|DE|HU]│
├───────────────┬──────────────────────────────────────────┬───────────────┤
│ FORGATÓKÖNYV  │                                          │ ÉLŐ ADATOK    │
│ [Csak valós|  │                                          │ Detonációk 412│
│  Vegyes]      │          SÖTÉT VILÁGTÉRKÉP               │ Megatonna  96 │
│ ▸ India–Pak.  │      izzó ívek · villanások · gyűrűk     │ Halott  34,1M │
│ ▸ NATO–Orosz  │           sodródó csóvák                 │ Sebesült 57M  │
│ ...           │                                          │ Érintett 210M │
│ SZEREPLŐK     │                                          │               │
│ USA ███░ 61%  │                                          │ ESEMÉNYNAPLÓ  │
│ RUS ██░░ 44%  │      „03:12 – Korai előrejelzés: 3 indítás…”│ 03:41 Detonáció│
│ RÉTEGEK ☑☑☐   │                                          │ Varsó, 300 kt │
├───────────────┴──────────────────────────────────────────┴───────────────┤
│ ◀◀ ▶ ▶▶ 1× 10× 60× 600×  ──●──────|────|──|||||───────  eseményjelölők  │
└──────────────────────────────────────────────────────────────────────────┘
```

- **Felső sáv:** forgatókönyv neve, UTC óra, T+ idő, DEFCON-szint (színváltással).
- **Bal panel:** szűrő (Csak valós / Vegyes), forgatókönyvlista rövid leírással, szereplők megmaradt arzenállal, rétegkapcsolók (pályák, hatásgyűrűk, csóvák, városnevek, népsűrűség).
- **Középen:** térkép; automatikus „operatőr” (forgatókönyv-vezérelt ráközelítések), amit a felhasználó bármikor felülbírálhat kézi mozgatással.
- **Jobb panel:** élő számlálók (animált számok), eseménynapló.
- **Narratív feliratok** a térkép alján (dokumentumfilm-stílus).
- **Alsó idővonal:** lejátszás, sebesség (1×–600×), tekerés, eseményjelölők sűrűsége mutatja az intenzitást.
- **Kattintás egy detonációra:** részletek (helyszín, robbanóerő, gyűrűsugarak, becsült áldozatok).
- **Indító képernyő:** rövid figyelmeztetés (fiktív, becsléseken alapuló modell); **Módszertan** panel a források megnevezésével.
- **Hang:** halk ambient zúgás, riasztási hangjelzés, tompa detonációk – alapból **némítva**, egy kattintással bekapcsolható (*saját döntés*).

### 8.6 Vizuális irány
- **Célgép** (*saját döntés*): Apple Silicon MacBook integrált GPU-val, Chrome/Safari, 60 fps. Ehhez sprite- és additív keverés alapú ragyogás (nem teljes képernyős többmenetes bloom); **Minőség: Magas / Normál** kapcsoló, a Magas kapcsolja be a drágább effekteket (utófeldolgozás, scanline, rázkódás).
- Vizuális referencia: nincs külső minta; a buildelő az első működő képernyőről mockupot/képernyőképet mutat a felhasználónak, mielőtt az összes forgatókönyvet kidolgozná.
- Majdnem fekete, mélykék alap; az országhatárok halvány cián vonalak; a szárazföld alig világosabb a tengernél.
- Akcentusok: cián/fehér (adatok), borostyán (riasztás), vörös-narancs (detonációk, támadó pályák); tömbönként megkülönböztethető színek.
- Monospace/kondenzált tipográfia a „terminál” hatáshoz, de jól olvasható méretekben.
- Detonáció: fehér villanás → narancs tűzgömb → halványuló vörös gyűrűk; nagy csapáshullámnál finom képernyő-felvillanás.

### 8.7 Későbbi fázisok (a terv része, nem v1)
- **B mód – interaktív parancsnoki mód:** célpontkijelölés, saját csapások indítása, szabályalapú ellenfél-logika, ugyanazon a motoron.
- **3D földgömb nézet**: a szimulációs motor (`state = f(scenario, t)`) renderelőfüggetlen, a vizuális rétegek egy vékony „renderelő” modulban élnek (*saját döntés*). Elsőként a deck.gl GlobeView / MapLibre globe vetület, mert így a meglévő rétegek (ívek, gyűrűk, csóvák) nagyrészt átvihetők; ha ez látványban kevés, egy Three.js-es gömbrenderelő ugyanazt az állapotot olvassa. v1-ben kerülni kell a csak lapos térképen működő trükköket a rétegekben: éjszakai fények, légkör, bloom; váltógomb a lapos és a gömb nézet között.
- Forgatókönyv-szerkesztő, megosztható linkek.

## 9. A buildelőre bízva
- UI-könyvtár (vanilla / Preact / Lit), állapotkezelés.
- Csóvamodell-paraméterek és a dózis–hatás görbék pontos paraméterei (nyilvános szakirodalom alapján, a Módszertan panelen dokumentálva).
- A forgatókönyvek konkrét célpontjai és időzítése (hihető, nyilvános ismereteken alapuló, de nem „haditerv”).
- Tesztelés: a hatásmodell és az áldozatbecslés egységtesztekkel; a vizuális rész kézi/böngészős ellenőrzéssel.
