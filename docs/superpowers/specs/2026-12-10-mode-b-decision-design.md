# B mód: „Döntési helyzet” – tervdokumentum

Dátum: 2026-12-10 · Állapot: jóváhagyásra vár (a felhasználó döntéseivel frissítve) · Előzmény: [A mód tervdokumentuma](2026-12-06-atomic-war-simulation-design.md)

## 1. Szándék és miért

Az A mód (filmszerű lejátszás) megmutatja, mi történik egy atomháborúban. A B mód azt adja hozzá, amit nézőként nem lehet átélni: **a döntés súlyát**. A néző egy válsághelyzetben az egyik fél vezetése, kevés információval és fogyó idővel dönt, és a térképen közvetlenül látja, hogy a döntései – és az ellenfél válaszai – mibe kerülnek emberéletben.

A cél a megértés, nem a győzelem: hogyan szalad el egy eszkaláció, milyen kicsi a mozgástér, és mennyivel többe kerül minden lépés, mint az előző.

## 2. Célok

1. Válsághelyzet és oldal választása, majd időben futó szimuláció, amely **döntési pontokon megáll**.
2. Döntési pontonként rövid helyzetjelentés, **fogyó döntési idő**, 3–4 lehetőség (az eszkalációs létra fokai).
3. Katonai csapásnál a néző **maga jelöli ki a célpontokat** a térképen, **szűkített listából** (a döntéshez tartozó katonai helyszínek), fegyvert és robbanási módot választ, és indítás előtt **előnézetben** látja a hatássugarakat és a becsült áldozatokat.
4. **Szabályalapú ellenfél** országonkénti doktrínával; a viselkedése determinisztikus (ugyanazok a döntések → ugyanaz a játék).
5. **Utólagos áttekintés** a végén: a döntések idővonala, a végső számok, a teljes térkép tekerhető idővonallal, és egy **összevetés** az alternatív úttal.
6. Minden a meglévő motoron fut: ugyanaz a térkép, hatásmodell, áldozatszámítás, csóva, hang, három nyelv.

## 3. Nem célok (B mód v1)

- Szabad parancsnoki mód (bármit, bármikor, bárhová).
- Városok mint a néző által kijelölhető célpontok.
- Többjátékos mód, nyelvi modellel (MI-vel) működő ellenfél.
- Forgatókönyv-szerkesztő, megosztható linkek (a játék azonban visszajátszható formában tárolódik, hogy később ráépülhessenek).
- 3D földgömb, mobil optimalizálás.

## 4. Anti-célok (kudarc akkor is, ha „működik”)

- **Győzelemérzet:** pontszám, „nyertél/vesztettél”, teljesítmények, ranglista, diadalmas hang vagy felirat.
- **Célpontválasztó eszköz:** valós városok szabad célzása, „optimális” célpontlisták, pontossági igény.
- A döntés utáni számítás miatt **akadó vagy hosszan lefagyó** felület.
- Az ellenfél-modell **előrejelzésként** való bemutatása.

## 5. Kényszerek

- Az A mód összes szabálya érvényes (CLAUDE.md): három nyelv, minden robbanófej megjelenik és beszámít, nincs hálózati kérés a saját forráson kívül, 60 fps, komor hangvétel, TDD a `src/sim` alatt, böngészős ellenőrzés a felületre.
- Az A mód nem romolhat: a meglévő tesztek és a regressziós rögzítés változatlanul zöld.
- A döntések után a számlálók legfeljebb **~3 másodpercen belül** frissüljenek (közben látható jelzéssel); az előnézet becslése **~0,5 másodpercen belül**.

## 6. Megközelítések

| # | Megközelítés | Előny | Hátrány | Döntés |
|---|---|---|---|---|
| A | Csak döntési pontok, célpontkijelölés nélkül | legegyszerűbb, hangvételben a legbiztonságosabb | a térkép csak nézni való, kevés átélés | Elvetve |
| B | Szabad parancsnoki mód | legszabadabb | játékká és célpontválasztó eszközzé válik – az A mód tervdokumentuma kizárja | Elvetve |
| C | Döntési pontok + célpontkijelölés szűkített katonai listából | megvan a célzás súlya, mégsem játék; a meglévő motorra jól ráépül | több szerzői munka (döntések, doktrínák) | **Választva (felhasználó)** |

## 7. Amit a felhasználó eldöntött

- A **C** megközelítés.
- **A néző „teljes csapása” a terv szerint városokat is ér** (a megfelelő A módú forgatókönyv hullámai alapján). A néző városokat soha nem jelöl ki maga; a megerősítés előtt a felület kimondja, hány várost érint a csapás, és mennyi a becsült halottszám.
- A javasolt keret: nincs pontszám és győzelem; döntési pontok fogyó idővel; célpontok szűkített listából, előnézettel; szabályalapú ellenfél; utólagos áttekintés összevetéssel.

## 8. A terv

### 8.1 Belépés és felépítés
- A felső sávban **módváltó**: „Lejátszás” | „Döntési helyzet”. A B mód saját bal oldali panelt kap (válsághelyzet- és oldalválasztó), a térkép, a statisztika, az eseménynapló és a részletablak közös.
- Indításkor rövid figyelmeztető képernyő (az A mód nyitóképernyőjének mintájára): ez modell, nem előrejelzés; az ellenfél viselkedése illusztratív.

### 8.2 Válsághelyzetek (v1)
Négy, a meglévő valós forgatókönyvekre épülő nyitány, mindkét oldal választható:

| Válsághelyzet | Felek | Mire tanít |
|---|---|---|
| Téves riasztás | USA / Oroszország | bizonytalan információ, „indítás riasztásra” nyomása |
| India–Pakisztán | India / Pakisztán | alacsony küszöb, gyors eszkaláció két közeli fél között |
| Tajvani-szoros | USA / Kína | hagyományos konfliktusból atomküszöb |
| NATO–Oroszország | NATO / Oroszország | taktikai fegyver bevetése és a válasz dilemmája |

Minden válsághelyzet: bevezető szöveg, kezdő DEFCON, a felek arzenálja (a meglévő `arsenals.ts`-ből), a felek **célpontkészlete** (katonai helyszínek a `places.ts`-ből), a felek „nagy csapás” terve (a megfelelő A módú forgatókönyv hullámaiból), és a doktrína-paraméterek.

### 8.3 Eszkalációs létra és döntési pontok
- Közös, válsághelyzettől független **eszkalációs létra** (szintek), pl.: 0 várakozás/tárgyalás · 1 riasztás emelése (DEFCON) · 2 figyelmeztető robbantás lakatlan területen · 3 korlátozott katonai csapás (1–3 célpont) · 4 kiterjedt katonai csapás · 5 teljes csapás (a terv szerint, városokat is érint; a néző nem jelöl ki városokat).
- **Döntési pont** keletkezik: a válsághelyzet forgatókönyvezett pontjain (pl. „radar jelez”), ha az ellenfél lépett, vagy ha a néző korábbi döntése következményeként (pl. becsapódás után). Egy játék tipikusan 5–8 döntési pontból áll.
- A felkínált lehetőségek a helyzettől függenek (pl. várakozás mindig van; teljes csapás csak magasabb DEFCON-on). A szövegek a létraszintből és a válsághelyzet sablonjaiból állnak össze, három nyelven.
- **Döntési idő:** valós idejű számláló (alapból 90 s, helyzettől függően 45–120 s). Lejártakor az alapértelmezett lépés a **várakozás** – ezt a felület előre jelzi. A beállításokban kikapcsolható („Időkorlát nélkül”). A böngészőlap elrejtésekor a számláló megáll.
- Döntés közben a szimulációs idő áll; döntés után a szimuláció fut (automatikus gyorsítással), amíg a következő döntési pont el nem jön.

### 8.4 Célpontkijelölés
- A 3–4. szinten a térképen a döntéshez **engedélyezett katonai helyszínek** jelennek meg kattintható jelölőként; más hely nem választható.
- Célpontonként: fegyver (a fél arzenáljából elérhető hordozó + robbanóerő) és robbanási mód (légi/földi). A hordozót a program a távolság alapján javasolja (a meglévő hatótáv-osztályokkal).
- **Előnézet:** a kijelölt célpont körül a hatássugarak gyűrűi és egy becsült áldozatszám (egyetlen robbanásra, átfedés nélkül – a felület ezt jelzi: „becslés”).
- Indítás előtt összesítő („3 robbanófej, 450 kt, becslés: kb. N halott”) és megerősítés.
- **Teljes csapásnál** nincs kijelölés: a megerősítő ablak a terv összesítőjét mutatja, köztük azt, hogy **hány várost érint** és mennyi a becsült halottszám („Ez a csapás 38 várost is érint. Becslés: kb. 41 millió halott.”).

### 8.5 Ellenfél-logika
- Determinisztikus szabályrendszer, országonkénti **doktrína-paraméterekkel**: atomküszöb (milyen szintű lépésre válaszol atomfegyverrel), arányosság (a kapott csapásra milyen szinttel felel), riasztásra indítás hajlandósága, de-eszkalációs hajlandóság.
- A kiszámíthatatlanságot a meglévő magolt `mulberry32` adja; a mag a válsághelyzet magjából és az addigi döntések lenyomatából számolódik, így ugyanaz a döntéssor mindig ugyanazt a játékot adja.
- Az ellenfél célpontjai a saját célpontkészletéből jönnek; magas szinten (teljes csapás) a meglévő forgatókönyvi terv szerint városokat is érhet – ez a következmények valós súlyát mutatja.
- **Vége:** ha két egymást követő döntési ponton egyik fél sem eszkalál (tűzszünet), ha a teljes csapás lezajlott, vagy ha a szimulációs idő eléri a válsághelyzet felső határát.

### 8.6 Motor
- A játék állapota = **válsághelyzet + döntések listája** (idő, szint, célpontok, fegyverek). Ebből determinisztikusan összeáll egy `Scenario`, és onnantól a meglévő `expandScenario` → `computeState` lánc fut. Így az A mód determinizmusa és tekerhetősége a B mód áttekintésében is megmarad.
- Az áldozatszámításnak tudnia kell **menet közben új robbanásokat hozzáadni**, nem csak a teljes forgatókönyvet egyben számolni. A cél: döntés után ≤ ~3 s a frissítésig.
- Az előnézethez gyors, egyetlen robbanásra szóló becslés kell (a háttérszálon).

### 8.7 Utólagos áttekintés
- A döntések idővonala (melyik döntési pont, mit választottál, mit lépett az ellenfél), a végső számok, és a teljes játék **tekerhető** lejátszása (az A mód idővonalával).
- **Összevetés:** egy alternatív út eredménye – „ha az első döntési pontnál a várakozást választod, és utána is mindig a legenyhébb lépést” – ugyanazzal a motorral és ugyanazzal a maggal számolva. Szöveg, nem értékelés: „Ezen az úton X halott; a te utadon Y.”
- Hivatkozás a megfelelő A módú forgatókönyvre.
- Nincs pontszám, osztályzat, „siker” vagy „kudarc” szó.

### 8.8 Módszertan és hangvétel
- A Módszertan panel új szakasza: az ellenfél-modell illusztratív, egyszerű szabályokon alapul, nem előrejelzés; az előnézet becslés.
- A hang: ugyanaz a visszafogott hangkészlet; döntési pontnál halk jelzés, semmi diadalmas.

### 8.9 Tesztelés
- TDD: eszkalációs létra, döntési pontok keletkezése, ellenfél-szabályok, döntéssor → forgatókönyv összeállítás, determinizmus (ugyanaz a döntéssor ugyanazt az állapotot adja), az alternatív út számítása, a menet közbeni áldozatszámítás egyezése a teljes újraszámolással.
- A felület böngészős ellenőrzése képernyőképekkel / GIF-fel, mindhárom nyelven.

### 8.10 Pontosítások a tervezés során (saját döntések)
- **Forgatókönyvezett és generált rész:** válsághelyzetenként csak a **nyitány** van megírva (kezdő DEFCON, bevezető események, az első döntési pont). Onnantól egy **közös szabálymotor** dolgozik a válsághelyzet sablonjaiból (szövegek, célpontkészletek, doktrínák) – nem kézzel írt elágazó fa.
- **Az ellenfél is ugyanazon a létrán lép**, és a csapásai két döntési pont között is becsapódhatnak (a gyorsított futás alatt); egy becsapódás vagy egy észlelt indítás **új döntési pontot** nyit.
- A néző oldalát is érheti az első csapás (pl. Téves riasztás: a radarjelzés a néző oldalán jelentkezik).
- **Döntési idő és determinizmus:** a lejárt idő egy közönséges „várakozás” döntésként tárolódik; a valós óra (és a lap elrejtése) csak a felületet érinti, a szimulációba és a mag lenyomatába nem kerül be.
- **Összevetés:** ugyanazzal a válsághelyzet-maggal és ugyanazokkal az ellenfél-szabályokkal számolódik, a néző helyett a „legenyhébb lépés” stratégiával. Ha az alternatív út is eszkalálódik, ezt semlegesen kimondja („Ezen az úton is eszkaláció történt: X halott”).
- **Arzenál:** a felhasznált robbanófejek fogynak (az `arsenals.ts` kerekített számaiból indulva). A néző hordozótípust és robbanóerőt választ a célpont távolságán belül elérhetőkből, nem egyedi robbanófejet; az ellenfélre ugyanez a korlát vonatkozik.
- **~3 s cél:** a legrosszabb esetre (teljes csapás) is érvényes. Ha a háttérszálon végzett teljes újraszámolás a célgépen mérve 3 s alatt marad, az elfogadható; különben menet közbeni (inkrementális) számolás kell.
- **Tárolás:** a játék (válsághelyzet + döntések) memóriában, szerializálható típusként él; mentés és megosztás később.
- **Szűrő:** a „Csak valós / Vegyes” szűrő a B módra nem vonatkozik (v1-ben csak valós államok).

## 9. A buildelőre bízva

- A létraszintek pontos neve és a lehetőségek feltételei; a doktrína-paraméterek konkrét értékei (hihető, nyilvános ismeretek alapján, a Módszertanban dokumentálva).
- A válsághelyzetenkénti célpontkészletek és a döntési pontok forgatókönyvezett időpontjai.
- A menet közbeni áldozatszámítás megvalósítása (pl. a cellaállapot megtartása a háttérszálban, vagy gyors teljes újraszámolás), amíg a ~3 s cél teljesül és az eredmény egyezik a teljes számolással.
- A panelek pontos elrendezése az A mód vizuális nyelvén belül.
