# Forgatókönyv-szerkesztő és megosztható linkek – rövid tervdokumentum

Dátum: 2026-12-15 · Állapot: megvalósítva · Előzmény: [A mód](2026-12-06-atomic-war-simulation-design.md), [B mód](2026-12-10-mode-b-decision-design.md)

## Szándék

Az ütemterv utolsó pontja. A néző két dolgot kap: (1) a betöltött forgatókönyvről „mi lenne, ha” kérdéseket tehet fel, és látja, mennyit változnak a számok; (2) amit lát, azt linkként továbbadhatja – a lejátszás egy pillanatát, vagy egy döntési mód menetét.

A felhasználó kérte, hogy kevés kérdés legyen; az alábbi döntések a buildelő saját döntései (*saját döntés*), indoklással.

## Célok, nem célok, anti-célok

- Cél: módosított változat a meglévő forgatókönyvekből; megosztható link mindkét módban; minden három nyelven; a determinizmus és a regressziós rögzítés változatlan.
- Nem cél: új forgatókönyvek szerkesztése nulláról, mentés szerverre, rövidített linkek.
- **Anti-cél (a B mód tervdokumentumából örökölve):** célpontválasztó eszköz, valós városok szabad célzása. Ezért a szerkesztő *nem* jelöl ki célpontot.

## Megközelítések

| # | Megközelítés | Előny | Hátrány | Döntés |
|---|---|---|---|---|
| A | Szabad szerkesztő: célpontok kattintással, fegyverek, időzítés | a legszabadabb | célpontválasztó eszközzé válik – az anti-cél | Elvetve |
| B | Változat-szerkesztő: a forgatókönyv saját csapásainak arányosítása | megválaszolja a „mi lenne, ha” kérdéseket, nem céloz; kicsi és determinisztikus | nem lehet vele új helyzetet írni | **Választva (*saját döntés*)** |
| C | Csak megosztható link, szerkesztő nélkül | legkisebb | az ütemterv „szerkesztő” része kimarad | Elvetve |

## A terv

- **Változat** (`src/scenarios/variant.ts`, tiszta függvény): felenként az indítások aránya (0, 10, 25, 50, 75, 100 %, egyenletesen elosztva a forgatókönyv sorrendjében), a robbanóerő (25–200 %), a robbanási magasság (a forgatókönyv szerint / mind légi / mind földfelszíni) és a csóva szele (8 irány). Az alapértelmezett változat magát a forgatókönyvet adja vissza. A módosított változat t = 0-kor naplóbejegyzést kap; a feliratok az eredetit írják le, ezt a panel, a napló és a Módszertan is kimondja.
- **Szerkesztő** (bal panel, a lista alatt): legördülő mezők, „Ezt a változatot mutasd” és „Eredeti” gomb. Az alkalmazás a lejátszás idejét és állapotát megtartja.
- **Link** (`src/ui/shareLink.ts`): az állapot a `#` utáni részben, nem megy szerverre. Lejátszás: `#s=<id>&t=<mp>[&n.<fél>=<%>][&y=<%>][&b=air|surface][&w=<fok>]`. Döntési mód: `#c=<válság>&side=<fél>&d=<döntések>` (`.`-tal elválasztva; korlátozott csapás: `3~hely,fegyver,kt,a|s~…`). Az értelmezés szigorú: csak `[a-z0-9-]` azonosítók (a felek azonosítói lehetnek camelCase-ek is) és a szerkesztő lépései; a döntéseket a `playablePrefix` ellenőrzi, a hibás vagy fölösleges rész elmarad.
- **Megnyitás:** induláskor és a `hashchange` eseményre; utána a program törli a `#` részt. A döntési link a döntések után közvetlenül a következő döntési pontra ugrik, befejezett menetnél a végére és az áttekintésre.
- **Megosztás gomb** a felső sávban: vágólapra másol; ha ez nem sikerül, a link a címsorba kerül.
