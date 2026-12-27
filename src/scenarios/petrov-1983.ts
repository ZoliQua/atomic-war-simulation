// Serpukhov-15, 26 September 1983: a historical "what if". In history, the duty officer at the Soviet
// early-warning command centre, Lt Col Stanislav Petrov, judged a satellite report of five US missile launches to
// be a false alarm and did not pass it on as an attack. He was right: the system had mistaken sunlight reflected
// from high clouds for launches. This scenario follows the other path.
// Sources: D. E. Hoffman, "The Dead Hand" (2009), ch. 1; P. Aksenov, "Stanislav Petrov: The man who may have saved
// the world", BBC News, 26 September 2013; B. Fischer, "A Cold War Conundrum: The 1983 Soviet War Scare" (CIA Center
// for the Study of Intelligence, 1997). Forces and yields are rounded from public data on the weapons of the time
// (Minuteman II/III, Titan II, Poseidon C-3, Trident C-4; SS-18, SS-19, SS-17, SS-20, SS-N-6/8/18; the SS-11, the
// largest part of the Soviet ICBM force, is not shown) and from DIA, "Soviet Military Power 1983".
// Targets are generic site descriptions and cities, not the war plans of either side.
import type { LngLat } from '../sim/geo';
import type { Scenario } from '../sim/types';
import { H, L, ballistic, city, field, nearest, wave, type Launcher } from './build';
import { EU_CITY, EU_SITE, HIST_CITY, HIST_LAUNCH, HIST_SITE, LAUNCH, PATROL, RU_CITY, RU_SITE, US_CITY, US_SITE } from './places';

const HS = HIST_SITE;
const HC = HIST_CITY;
const US = US_SITE;
const UC = US_CITY;
const RU = RU_SITE;
const RC = RU_CITY;

/**
 * Nuclear stockpiles in 1983, rounded: United States 23 305 (US Department of Defense, stockpile transparency fact
 * sheet, 2010), Soviet Union 35 130–35 804 (FAS "Estimated Global Nuclear Warhead Inventories"; older Norris &
 * Kristensen tables).
 */
const STOCKPILE_1983 = { usa: 23300, ussr: 35000 } as const;

// ------------------------------------------------------------------------------------------------ launchers

const SU_ICBM_FROM: LngLat[] = [
  LAUNCH.ruKozelsk, LAUNCH.ruTatishchevo, LAUNCH.ruDombarovsky, LAUNCH.ruUzhur,
  LAUNCH.ruTeykovo, LAUNCH.ruYoshkarOla, LAUNCH.ruNovosibirsk, LAUNCH.ruIrkutsk,
];
const suIcbm: Launcher = (_p, i, at) => ballistic(SU_ICBM_FROM[i % SU_ICBM_FROM.length]!, at);
const suSlbm: Launcher = (_p, i) => ({ carrier: 'slbm', from: i % 3 === 0 ? PATROL.ruBarentsSea : PATROL.ruNorthAtlantic });
const SS20_FROM: LngLat[] = [LAUNCH.ruBelarus, LAUNCH.ruBryansk, LAUNCH.ruLuga, [30.0, 47.0]];
const ss20: Launcher = (_p, _i, at) => ballistic(nearest(SS20_FROM, at), at);
const US_ICBM_FROM: LngLat[] = [LAUNCH.usMontana, LAUNCH.usNorthDakota, LAUNCH.usWyoming];
const usIcbm: Launcher = (_p, i, at) => ballistic(US_ICBM_FROM[i % US_ICBM_FROM.length]!, at);
/** Titan II, still on alert in Arkansas and Kansas in 1983 (retired 1982–1987). */
const usTitan: Launcher = (_p, i, at) => ballistic(i % 2 === 0 ? HIST_LAUNCH.usArkansas : HIST_LAUNCH.usKansas, at);
const usSlbm: Launcher = (_p, i, at) => ({ carrier: 'slbm', from: at[0] > 90 ? PATROL.usPacific : i % 2 === 0 ? PATROL.usNorwegianSea : PATROL.usAtlantic });

// ------------------------------------------------------------------------------------------------ waves

/** Soviet ICBMs (SS-18, SS-19, SS-17; 0.5–0.75 Mt) at US missile fields, bombers, command and cities. */
const suIcbmWave = wave({
  actor: 'ussr', t0: 720, t1: 1080, yields: [550, 750, 550], launcher: suIcbm, spreadKm: 2,
  strikes: [
    field(US.malmstromIcbm, 80, 70),
    field(US.minotIcbm, 60, 60),
    field(US.warrenIcbm, 80, 75),
    field(HS.usGrandForksIcbm, 60, 55),
    field(HS.usEllsworthIcbm, 60, 60),
    field(HS.usWhitemanIcbm, 60, 55),
    field(HS.usLittleRockTitan, 12, 40),
    field(HS.usMcConnellTitan, 12, 40),
    field(HS.usDavisMonthanTitan, 8, 40),
    { place: US.omahaCommand, n: 4, burst: 'surface' },
    { place: US.coloradoCommand, n: 4, burst: 'surface' },
    { place: US.barksdaleBomber, n: 3 },
    { place: US.minotBomber, n: 3 },
    { place: US.ellsworthBomber, n: 2 },
    { place: US.dyessBomber, n: 2 },
    { place: US.travisAir, n: 2 },
    city(UC.washington, 10),
    city(UC.newYork, 10),
    city(UC.chicago, 8),
    city(UC.losAngeles, 8),
    city(UC.philadelphia, 5),
    city(UC.detroit, 5),
    city(UC.houston, 5),
    city(UC.sanFrancisco, 5),
    city(UC.boston, 4),
    city(UC.dallas, 4),
    city(UC.pittsburgh, 3),
    city(UC.stLouis, 3),
    city(UC.atlanta, 3),
    city(UC.seattle, 3),
    city(UC.minneapolis, 3),
    city(UC.baltimore, 3),
    city(UC.denver, 2),
    city(UC.kansasCity, 2),
  ],
});

/** Soviet submarine missiles (SS-N-6, SS-N-8, SS-N-18; 0.2–1 Mt) at submarine bases, ports and coastal cities. */
const suSlbmWave = wave({
  actor: 'ussr', t0: 840, t1: 1320, yields: [1000, 800, 200], launcher: suSlbm, spreadKm: 2,
  strikes: [
    { place: US.kingsBaySsbn, n: 4 },
    { place: US.bangorSsbn, n: 4 },
    { place: US.norfolkNaval, n: 4 },
    { place: US.sanDiegoNaval, n: 3 },
    { place: US.pearlHarborNaval, n: 2 },
    { place: US.capeCodRadar, n: 1 },
    { place: US.pituffikRadar, n: 1 },
    city(UC.newYork, 6),
    city(UC.washington, 4),
    city(UC.boston, 4),
    city(UC.philadelphia, 4),
    city(UC.miami, 3),
    city(UC.sanDiego, 3),
    city(UC.seattle, 3),
    city(UC.portland, 2),
    city(UC.norfolk, 2),
    city(UC.honolulu, 2),
    city(HC.newOrleans, 2),
  ],
});

/** SS-20 medium-range missiles (3 × 150 kt each) on NATO Europe. */
const ss20Wave = wave({
  actor: 'ussr', t0: 780, t1: 1260, yields: [150], launcher: ss20, spreadKm: 3,
  strikes: [
    city(EU_CITY.london, 8),
    city(EU_CITY.hamburg, 5),
    city(EU_CITY.munich, 5),
    city(EU_CITY.frankfurt, 6),
    city(HC.bonn, 4),
    city(EU_CITY.brussels, 4),
    city(EU_CITY.amsterdam, 4),
    city(EU_CITY.rome, 4),
    city(EU_CITY.milan, 3),
    city(HC.naples, 2),
    city(EU_CITY.birmingham, 3),
    city(EU_CITY.manchester, 3),
    city(EU_CITY.glasgow, 2),
    city(HC.istanbul, 3),
    { place: EU_SITE.ramsteinAir, n: 4 },
    { place: EU_SITE.lakenheathAir, n: 4 },
    { place: EU_SITE.buchelAir, n: 3 },
    { place: EU_SITE.volkelAir, n: 3 },
    { place: EU_SITE.kleineBrogelAir, n: 3 },
    { place: EU_SITE.avianoAir, n: 3 },
    { place: EU_SITE.ghediAir, n: 3 },
    { place: EU_SITE.incirlikAir, n: 3 },
    { place: EU_SITE.monsCommand, n: 3 },
    { place: EU_SITE.grafenwoehrGarrison, n: 4 },
    { place: EU_SITE.faslaneSsbn, n: 3 },
    { place: HS.usHolyLochSsbn, n: 3 },
    { place: EU_SITE.fylingdalesRadar, n: 2 },
    { place: EU_SITE.rotaNaval, n: 2 },
    { place: EU_SITE.naplesNaval, n: 2 },
  ],
});

/** US ICBMs (Minuteman III 170–335 kt, Minuteman II 1.2 Mt): Soviet missile forces, bases and command. */
const usIcbmWave = wave({
  actor: 'usa', t0: 1200, t1: 1500, yields: [335, 170, 1200], launcher: usIcbm, spreadKm: 2,
  strikes: [
    field(RU.kozelskIcbm, 50, 25),
    field(RU.tatishchevoIcbm, 50, 35),
    field(RU.dombarovskyIcbm, 40, 35),
    field(RU.uzhurIcbm, 40, 30),
    { place: RU.teykovoIcbm, n: 12, spreadKm: 12 },
    { place: RU.yoshkarOlaIcbm, n: 12, spreadKm: 12 },
    { place: RU.novosibirskIcbm, n: 12, spreadKm: 12 },
    { place: RU.irkutskIcbm, n: 12, spreadKm: 12 },
    { place: RU.nizhnyTagilIcbm, n: 12, spreadKm: 12 },
    { place: RU.yuryaIcbm, n: 12, spreadKm: 12 },
    { place: HS.suPlesetskIcbm, n: 12, spreadKm: 15, burst: 'surface' },
    { place: RU.moscowCommand, n: 24, spreadKm: 12, burst: 'surface' },
    { place: RU.engelsBomber, n: 4 },
    { place: RU.ukrainkaBomber, n: 4 },
    { place: RU.olenyaBomber, n: 4 },
    { place: RU.shaykovkaBomber, n: 4 },
    { place: RU.lipetskAir, n: 3 },
    { place: RU.kurskAir, n: 3 },
    { place: RU.chkalovskAir, n: 3 },
    { place: RU.lidaAir, n: 3 },
    { place: RU.baranovichiAir, n: 3 },
  ],
});

/** Titan II (W53, ~9 Mt), the largest US warheads of 1983: the hardened command centres around Moscow. */
const titanWave = wave({
  actor: 'usa', t0: 1230, t1: 1290, yields: [9000], launcher: usTitan, spreadKm: 6,
  strikes: [{ place: RU.moscowCommand, n: 6, spreadKm: 12, burst: 'surface' }],
});

/** US submarine missiles (Poseidon C-3 40 kt, Trident C-4 100 kt): naval bases and cities. */
const usSlbmWave = wave({
  actor: 'usa', t0: 1260, t1: 2160, yields: [40, 40, 100], launcher: usSlbm, spreadKm: 2,
  strikes: [
    { place: RU.gadzhiyevoSsbn, n: 8 },
    { place: HS.suSeverodvinskSsbn, n: 6 },
    { place: RU.vilyuchinskSsbn, n: 8 },
    { place: RU.severomorskNaval, n: 6 },
    { place: RU.baltiyskNaval, n: 4 },
    { place: RU.sevastopolNaval, n: 4 },
    { place: RU.vladivostokNaval, n: 6 },
    city(RC.moscow, 60),
    city(RC.stPetersburg, 30),
    city(HC.kyiv, 20),
    city(HC.kharkiv, 12),
    city(RC.minsk, 12),
    city(RC.novosibirsk, 12),
    city(RC.yekaterinburg, 12),
    city(RC.kazan, 10),
    city(RC.nizhnyNovgorod, 10),
    city(RC.chelyabinsk, 10),
    city(RC.samara, 10),
    city(RC.omsk, 8),
    city(RC.rostov, 8),
    city(RC.ufa, 8),
    city(RC.perm, 8),
    city(RC.volgograd, 8),
    city(RC.voronezh, 8),
    city(RC.saratov, 8),
    city(RC.krasnoyarsk, 8),
    city(EU_CITY.riga, 6),
    city(EU_CITY.vilnius, 4),
    city(EU_CITY.tallinn, 4),
    city(RC.murmansk, 6),
    city(RC.vladivostok, 8),
    city(RC.khabarovsk, 6),
    city(RC.irkutsk, 6),
  ],
});

// ------------------------------------------------------------------------------------------------ scenario

export const petrov1983: Scenario = {
  id: 'petrov-1983',
  type: 'real',
  historical: true,
  sources: [
    'D. E. Hoffman, “‘I Had A Funny Feeling in My Gut’”, The Washington Post, 10 February 1999.',
    'D. E. Hoffman, The Dead Hand: The Untold Story of the Cold War Arms Race and Its Dangerous Legacy, 2009.',
    'P. Aksenov, “Stanislav Petrov: The man who may have saved the world”, BBC News, 26 September 2013.',
    'B. B. Fischer, A Cold War Conundrum: The 1983 Soviet War Scare, CIA Center for the Study of Intelligence, 1997.',
    'National Security Archive, “Inside Able Archer 83”, briefing book, 6 December 2016.',
    'US Defense Intelligence Agency, Soviet Military Power 1983, chapters 2–3.',
    'US Department of Defense, “Increasing Transparency in the U.S. Nuclear Weapons Stockpile”, fact sheet, 3 May 2010.',
    'H. M. Kristensen, M. Korda, R. S. Norris et al., “Estimated Global Nuclear Warhead Inventories”, Federation of American Scientists.',
  ],
  year: 1983,
  populationYear: 1983,
  title: L('Serpukhov-15, September 1983', 'Serpuchow-15, September 1983', 'Szerpuhov–15, 1983. szeptember'),
  summary: L(
    'A historical what-if. In 1983 a Soviet officer judged a satellite warning of five US missiles to be a false alarm. Here it is passed on as an attack. Weapons and population of 1983.',
    'Ein historisches Was-wäre-wenn. 1983 hielt ein sowjetischer Offizier eine Satellitenwarnung vor fünf US-Raketen für einen Fehlalarm. Hier wird sie als Angriff weitergemeldet. Waffen und Bevölkerung von 1983.',
    'Történelmi „mi lett volna, ha”. 1983-ban egy szovjet tiszt téves riasztásnak ítélte öt amerikai rakéta műholdas jelzését. Itt támadásként jelentik tovább. 1983-as fegyverek és népesség.',
  ),
  startUtc: '1983-09-25T20:14:00Z', // 00:14 Moscow summer time (UTC+4, in force until 1 October 1983)
  durationSec: 3 * H,
  seed: 1983,
  actors: [
    {
      id: 'ussr', name: L('Soviet Union', 'Sowjetunion', 'Szovjetunió'), color: [235, 84, 60],
      countries: ['RUS', 'UKR', 'BLR', 'KAZ', 'LTU', 'LVA', 'EST', 'GEO', 'ARM', 'AZE', 'MDA', 'UZB', 'TKM', 'KGZ', 'TJK'],
      warheads: STOCKPILE_1983.ussr,
    },
    { id: 'usa', name: L('United States', 'Vereinigte Staaten', 'Egyesült Államok'), color: [110, 170, 255], countries: ['USA'], warheads: STOCKPILE_1983.usa },
  ],
  events: [
    { kind: 'camera', t: 0, center: [60, 60], zoom: 2.2, durationSec: 0 },
    { kind: 'defcon', t: 0, level: 4 },
    {
      kind: 'caption', t: 5, durationSec: 115,
      text: L(
        '26 September 1983, shortly after midnight Moscow time. At the early-warning command centre Serpukhov-15, the new satellite system reports the launch of a US intercontinental missile.',
        '26. September 1983, kurz nach Mitternacht Moskauer Zeit. In der Frühwarnzentrale Serpuchow-15 meldet das neue Satellitensystem den Start einer US-Interkontinentalrakete.',
        '1983. szeptember 26., röviddel moszkvai idő szerint éjfél után. A Szerpuhov–15 korai előrejelző központban az új műholdas rendszer egy amerikai interkontinentális rakéta indítását jelzi.',
      ),
    },
    {
      kind: 'log', t: 20, severity: 'warn',
      text: L(
        'Satellite warning: ICBM launch from the central United States. Reliability: highest.',
        'Satellitenwarnung: Start einer Interkontinentalrakete in der Mitte der Vereinigten Staaten. Zuverlässigkeit: höchste.',
        'Műholdas riasztás: interkontinentális rakéta indítása az Egyesült Államok középső részéről. Megbízhatóság: legmagasabb.',
      ),
    },
    {
      kind: 'caption', t: 120, durationSec: 115,
      text: L(
        'Three weeks earlier, Soviet air defence shot down a Korean airliner, killing all 269 people on board. Relations between the superpowers are at their worst in decades.',
        'Drei Wochen zuvor hat die sowjetische Luftabwehr ein koreanisches Verkehrsflugzeug abgeschossen; alle 269 Menschen an Bord kamen ums Leben. Die Beziehungen der Supermächte sind so schlecht wie seit Jahrzehnten nicht.',
        'Három héttel korábban a szovjet légvédelem lelőtt egy koreai utasszállító gépet; a fedélzeten lévő mind a 269 ember meghalt. A szuperhatalmak viszonya évtizedek óta nem volt ilyen rossz.',
      ),
    },
    {
      kind: 'log', t: 150, severity: 'critical',
      text: L('Further launches reported: five missiles in all.', 'Weitere Starts gemeldet: insgesamt fünf Raketen.', 'További indításokat jeleznek: összesen öt rakétát.'),
    },
    {
      kind: 'caption', t: 240, durationSec: 115,
      text: L(
        'The duty officer, Lieutenant Colonel Stanislav Petrov, has minutes to decide whether to report an attack. Ground radars cannot confirm it for some time yet.',
        'Der diensthabende Offizier, Oberstleutnant Stanislaw Petrow, hat Minuten, um zu entscheiden, ob er einen Angriff meldet. Die Bodenradare können ihn noch eine Weile nicht bestätigen.',
        'Az ügyeletes tisztnek, Sztanyiszlav Petrov alezredesnek perce van eldönteni, jelent-e támadást. A földi radarok még egy ideig nem tudják megerősíteni.',
      ),
    },
    {
      kind: 'caption', t: 360, durationSec: 115,
      text: L(
        'In history, he judged it a false alarm: an attack would not begin with five missiles. This is where the what-if begins: here, the warning is passed on as real.',
        'In der Geschichte hielt er es für einen Fehlalarm: Ein Angriff würde nicht mit fünf Raketen beginnen. Hier beginnt das Was-wäre-wenn: Hier wird die Warnung als echt weitergemeldet.',
        'A történelemben téves riasztásnak ítélte: egy támadás nem öt rakétával kezdődne. Itt kezdődik a „mi lett volna, ha”: itt a riasztást valósként jelentik tovább.',
      ),
    },
    { kind: 'defcon', t: 360, level: 2 },
    { kind: 'defcon', t: 600, level: 1 },
    {
      kind: 'caption', t: 600, durationSec: 120,
      text: L(
        'The Soviet leadership, long fearful of a surprise attack, orders a launch before the missiles can arrive.',
        'Die sowjetische Führung, die seit Langem einen Überraschungsangriff fürchtet, befiehlt den Start, bevor die Raketen eintreffen können.',
        'A szovjet vezetés, amely régóta meglepetésszerű támadástól tart, elrendeli az indítást, mielőtt a rakéták megérkezhetnének.',
      ),
    },
    { kind: 'camera', t: 720, center: [-20, 60], zoom: 1.7, durationSec: 4 },
    ...suIcbmWave,
    ...ss20Wave,
    ...suSlbmWave,
    {
      kind: 'log', t: 780, severity: 'critical',
      text: L(
        'US early-warning satellites detect a massive launch across the Soviet Union.',
        'US-Frühwarnsatelliten erfassen einen massiven Start in der ganzen Sowjetunion.',
        'Az amerikai korai előrejelző műholdak tömeges rakétaindítást észlelnek a Szovjetunió területén.',
      ),
    },
    {
      kind: 'caption', t: 840, durationSec: 300,
      text: L(
        'In Washington, this warning is real. SS-20 missiles are also on their way to Western Europe; they need only minutes.',
        'In Washington ist diese Warnung echt. Auch SS-20-Raketen sind auf dem Weg nach Westeuropa; sie brauchen nur Minuten.',
        'Washingtonban ez a riasztás valós. SS-20-as rakéták is úton vannak Nyugat-Európa felé; nekik csak percek kellenek.',
      ),
    },
    { kind: 'camera', t: 1150, center: [10, 50], zoom: 3.0, durationSec: 4 },
    ...usIcbmWave,
    ...titanWave,
    ...usSlbmWave,
    {
      kind: 'caption', t: 1200, durationSec: 600,
      text: L(
        'The US launch order is transmitted before the Soviet warheads arrive. Bombers take off as well, but their flights last for hours and they are left out here.',
        'Der US-Startbefehl wird übermittelt, bevor die sowjetischen Sprengköpfe eintreffen. Auch Bomber steigen auf, doch ihre Flüge dauern Stunden; sie sind hier nicht dargestellt.',
        'Az amerikai indítási parancsot még a szovjet robbanófejek érkezése előtt továbbítják. Bombázók is felszállnak, de repülésük órákig tart; ezeket itt nem mutatjuk.',
      ),
    },
    { kind: 'camera', t: 1900, center: [-95, 42], zoom: 3.2, durationSec: 5 },
    {
      kind: 'caption', t: 1950, durationSec: 700,
      text: L(
        'The Soviet warheads arrive. Most fall on missile fields across the Great Plains; surface bursts there raise heavy fallout downwind.',
        'Die sowjetischen Sprengköpfe schlagen ein. Die meisten treffen Raketenfelder in den Great Plains; Bodendetonationen erzeugen dort schweren Fallout in Windrichtung.',
        'Becsapódnak a szovjet robbanófejek. A legtöbb a Nagy-síkság rakétamezőit éri; az ottani földfelszíni robbanások a szél irányában súlyos radioaktív csapadékot okoznak.',
      ),
    },
    { kind: 'camera', t: 2700, center: [45, 55], zoom: 2.8, durationSec: 5 },
    {
      kind: 'caption', t: 2750, durationSec: 900,
      text: L(
        'US warheads arrive in the Soviet Union, from Kyiv and Minsk to the Pacific coast.',
        'US-Sprengköpfe schlagen in der Sowjetunion ein, von Kyjiw und Minsk bis zur Pazifikküste.',
        'Amerikai robbanófejek csapódnak be a Szovjetunióban, Kijevtől és Minszktől a csendes-óceáni partvidékig.',
      ),
    },
    { kind: 'camera', t: 4500, center: [0, 50], zoom: 1.5, durationSec: 6 },
    {
      kind: 'caption', t: 4600, durationSec: 1800,
      text: L(
        'In reality, Petrov reported a malfunction. He was right: the satellites had mistaken sunlight reflected from high clouds for missile launches.',
        'In Wirklichkeit meldete Petrow eine Fehlfunktion. Er hatte recht: Die Satelliten hatten von hohen Wolken reflektiertes Sonnenlicht für Raketenstarts gehalten.',
        'A valóságban Petrov rendszerhibát jelentett. Igaza volt: a műholdak a magas felhőkről visszavert napfényt nézték rakétaindításnak.',
      ),
    },
    {
      kind: 'caption', t: 6500, durationSec: 1900,
      text: L(
        'Six weeks later, the NATO exercise Able Archer 83 heightened Soviet fears of a surprise attack once more.',
        'Sechs Wochen später verstärkte die NATO-Übung Able Archer 83 die sowjetische Furcht vor einem Überraschungsangriff erneut.',
        'Hat héttel később az Able Archer 83 NATO-hadgyakorlat ismét felerősítette a szovjet félelmet egy meglepetésszerű támadástól.',
      ),
    },
    {
      kind: 'caption', t: 8500, durationSec: 2200,
      text: L(
        'Sources: D. E. Hoffman, The Dead Hand (2009); BBC News, 26 September 2013; B. Fischer, A Cold War Conundrum (CIA, 1997); DIA, Soviet Military Power (1983).',
        'Quellen: D. E. Hoffman, The Dead Hand (2009); BBC News, 26. September 2013; B. Fischer, A Cold War Conundrum (CIA, 1997); DIA, Soviet Military Power (1983).',
        'Források: D. E. Hoffman: The Dead Hand (2009); BBC News, 2013. szeptember 26.; B. Fischer: A Cold War Conundrum (CIA, 1997); DIA: Soviet Military Power (1983).',
      ),
    },
  ],
};
