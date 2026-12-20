# Globális hatások – rövid terv

**Cél:** a felhasználó kérése szerint („Globális hatások, szövegen és térképen is a bizonytalansági faktorokkal”) a hosszú távú, globális következmények becslése szövegben és a térképen, a bizonytalanság nyílt megmutatásával.

**Mit mutat:** a jobb panel „Globális hatások (becslés)” része a mutatott pillanatig történt robbanásokra, mintha a háború ott érne véget:
- korom a sztratoszférában (Tg),
- legnagyobb globális lehűlés (°C),
- éhhaláltól fenyegetettek a 2. évben,
mindegyik alacsony–középső–magas tartománnyal, és egy „Miért ilyen széles a tartomány” lista (korom, klímamodellek, élelmiszer-rendszer, vázlatos térkép). A számlálókba nem kerül bele.

**Modell (`src/sim/global.ts`, állandók a `params.ts`-ben):**
- leégett terület 15 kt-onként kb. 13 km², a robbanóerővel arányos (Toon 2007); az ott élők száma (`firePop`) a népességrácsból, átfedésnél egyszer;
- korom = leégett lakosság × 150 kg (kalibráció: 100 × 15 kt dél-ázsiai városokon kb. 5 Tg); tartomány 0,1×–2× (Reisner 2018 ↔ Toon 2007);
- lehűlés = 3,7 · ln(1 + S/10) °C (Xia 2022, Robock 2007 illesztés), ±30 % modellszórás; időbeli lefutás: hetek alatt kialakul, 2 évig tart, 6 éves lecsengés;
- éhezők: Xia 2022 táblázatából interpolálva (kereskedelem nélkül).

**Térkép:** „Megjelenítés a térképen” kapcsoló, becslésválasztó (alacsony/középső/magas) és évcsúszka (0–10 év). Vázlatos regionális mintázat: erősebb a kontinensek fölött és az északi közepes/magas szélességeken, gyengébb az óceánok, a trópusok és a déli félteke fölött; területtel súlyozott átlaga a globális érték. Egy BitmapLayer a 0,5°-os rácsból, mindkét vetületben; csak a bemenet változásakor épül újra.

**Megközelítések:** (1) vázlatos, illesztett modell + vázlatos térkép – ezt választottuk, mert őszintén mutatja a bizonytalanságot és nem igényel hálózati adatot; (2) publikált klímamodell-mezők beágyazása – nagy adat, licenckérdések, és hamis pontosságot sugallna; (3) csak szöveg – nem teljesíti a „térképen is” kérést.

**Anti-cél:** nem pontos előrejelzés, nincs „győzelem” vagy pontszám; a módszertani ablak „Globális hatások” része leírja a közelítéseket.
