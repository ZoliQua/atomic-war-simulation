// Taiwan Strait, 2030. An escalation path of the kind examined in public war games and studies (e.g. CSIS "The
// First Battle of the Next War", 2023, which stayed conventional; nuclear escalation from there is this
// scenario's assumption). Arsenal sizes from FAS 2025. Targets are cities and generically described military
// sites at approximate public locations; this is not a model of either state's war plans.
import type { LngLat } from '../sim/geo';
import type { Scenario } from '../sim/types';
import { ARSENALS } from './arsenals';
import { H, L, ballistic, city, field, wave, type Launcher } from './build';
import { ASIA_SITE, CN_CITY, CN_SITE, LAUNCH, PATROL, US_CITY, US_SITE } from './places';

// ------------------------------------------------------------------------------------------------ launchers

const CN_ICBM_FROM: LngLat[] = [LAUNCH.cnYumen, LAUNCH.cnHami, LAUNCH.cnOrdos, LAUNCH.cnLuoyang];
const CN_REGIONAL_FROM: LngLat[] = [LAUNCH.cnShangrao, LAUNCH.cnYongan, LAUNCH.cnGanzhou];

/** Chinese land-based missiles: regional bases for Japan and Guam, missile fields for North America. */
const cnMissile: Launcher = (p, i) =>
  ballistic(p.at[0] > 0 && p.at[0] < 150 ? CN_REGIONAL_FROM[i % CN_REGIONAL_FROM.length]! : CN_ICBM_FROM[i % CN_ICBM_FROM.length]!, p.at);
/** Every third warhead on North America from a submarine in the western Pacific. */
const cnStrategic: Launcher = (p, i, at) => (p.at[0] < 0 && i % 3 === 2 ? { carrier: 'slbm', from: PATROL.cnWesternPacific } : cnMissile(p, i, at));

const US_ICBM_FROM: LngLat[] = [LAUNCH.usMontana, LAUNCH.usNorthDakota, LAUNCH.usWyoming];
/** US submarines in the Philippine Sea and the North Pacific. */
const usSlbm: Launcher = (p, i) => ({ carrier: 'slbm', from: p.at[1] < 32 && i % 3 !== 2 ? PATROL.usPhilippineSea : PATROL.usPacific });
/** Every third US warhead from a missile field in the United States, the rest from submarines. */
const usStrategic: Launcher = (p, i, at) => (i % 3 === 0 ? ballistic(US_ICBM_FROM[i % US_ICBM_FROM.length]!, p.at) : usSlbm(p, i, at));

// ------------------------------------------------------------------------------------------------ waves

const A = ASIA_SITE;
const C = CN_SITE;
const CC = CN_CITY;
const U = US_SITE;
const UC = US_CITY;

/** Two 200 kt warheads on Guam's air and naval bases. */
const guam = wave({
  actor: 'china', t0: 2.5 * H, t1: 2.5 * H + 30, yields: [200], launcher: cnMissile, spreadKm: 0.5,
  strikes: [{ place: U.andersenAir, n: 1 }, { place: U.guamNaval, n: 1 }],
});

/** US strikes on PLA air, naval and missile bases opposite Taiwan. */
const usTheatre = wave({
  actor: 'usa', t0: 3.2 * H, t1: 3.6 * H, yields: [8, 90, 90, 455], launcher: usSlbm, spreadKm: 1.5,
  strikes: [
    { place: C.longtianAir, n: 6 },
    { place: C.huianAir, n: 6 },
    { place: C.zhangzhouAir, n: 6 },
    { place: C.luqiaoAir, n: 6 },
    { place: C.quzhouAir, n: 6 },
    { place: C.shuimenAir, n: 6 },
    { place: C.ningboNaval, n: 6 },
    { place: C.zhoushanNaval, n: 6 },
    { place: C.xiamenNaval, n: 6 },
    { place: C.shangraoMissile, n: 12, spreadKm: 6, burst: 'surface' },
    { place: C.yonganMissile, n: 12, spreadKm: 6, burst: 'surface' },
    { place: C.ganzhouMissile, n: 10, spreadKm: 6, burst: 'surface' },
    { place: C.meizhouMissile, n: 10, spreadKm: 6, burst: 'surface' },
    { place: C.jinhuaMissile, n: 10, spreadKm: 6, burst: 'surface' },
  ],
});

/** Chinese strikes on US bases in Japan, the Pacific and on the West Coast. */
const chinaBases = wave({
  actor: 'china', t0: 4.0 * H, t1: 4.4 * H, yields: [250, 200, 300], launcher: cnStrategic, spreadKm: 1.5,
  strikes: [
    { place: A.kadenaAir, n: 8 },
    { place: A.yokosukaNaval, n: 6 },
    { place: A.misawaAir, n: 4 },
    { place: A.iwakuniAir, n: 4 },
    { place: A.saseboNaval, n: 4 },
    { place: U.andersenAir, n: 4 },
    { place: U.guamNaval, n: 4 },
    { place: U.pearlHarborNaval, n: 6 },
    { place: U.bangorSsbn, n: 6 },
    { place: U.sanDiegoNaval, n: 6 },
    { place: U.travisAir, n: 4 },
    { place: U.lewisMcChordAir, n: 4 },
    { place: U.elmendorfAir, n: 4 },
    { place: U.vandenbergAir, n: 2 },
    { place: U.bealeRadar, n: 2 },
    { place: U.kingsBaySsbn, n: 4 },
    { place: U.norfolkNaval, n: 4 },
    { place: U.omahaCommand, n: 2, burst: 'surface' },
    { place: U.coloradoCommand, n: 2, burst: 'surface' },
    { place: U.barksdaleBomber, n: 3 },
    { place: U.whitemanBomber, n: 3 },
    { place: U.minotBomber, n: 3 },
  ],
});

/** US strikes on China's missile fields, submarine base, bombers and command. */
const usStrategicWave = wave({
  actor: 'usa', t0: 5.0 * H, t1: 5.3 * H, yields: [300, 455, 90], launcher: usStrategic, spreadKm: 2,
  strikes: [
    field(C.yumenIcbm, 40, 30),
    field(C.hamiIcbm, 40, 30),
    field(C.ordosIcbm, 30, 25),
    { place: C.luoyangMissile, n: 15, spreadKm: 10, burst: 'surface' },
    { place: C.yulinSsbn, n: 8 },
    { place: C.neixiangBomber, n: 6 },
    { place: C.qingdaoNaval, n: 6 },
    { place: C.beijingCommand, n: 15, spreadKm: 10, burst: 'surface' },
  ],
});

/** Cities. */
const chinaCities = wave({
  actor: 'china', t0: 5.8 * H, t1: 6.4 * H, yields: [250, 200, 300, 3000], launcher: cnStrategic, spreadKm: 4,
  strikes: [
    city(UC.seattle, 12), city(UC.portland, 7), city(UC.sanFrancisco, 14), city(UC.losAngeles, 18),
    city(UC.sanDiego, 9), city(UC.sacramento, 6), city(UC.honolulu, 7), city(UC.anchorage, 5),
    city(UC.phoenix, 6), city(UC.denver, 6), city(UC.washington, 14), city(UC.newYork, 18),
    city(UC.chicago, 14), city(UC.houston, 9), city(UC.dallas, 8), city(UC.boston, 6),
    city(UC.atlanta, 6), city(UC.philadelphia, 7),
  ],
});
const usCities = wave({
  actor: 'usa', t0: 6.0 * H, t1: 6.5 * H, yields: [90, 455, 300], launcher: usStrategic, spreadKm: 4,
  strikes: [
    city(CC.beijing, 25), city(CC.shanghai, 22), city(CC.guangzhou, 15), city(CC.shenzhen, 12),
    city(CC.tianjin, 10), city(CC.chongqing, 8), city(CC.chengdu, 8), city(CC.wuhan, 9),
    city(CC.nanjing, 8), city(CC.hangzhou, 8), city(CC.xian, 6), city(CC.shenyang, 6),
    city(CC.qingdao, 5), city(CC.fuzhou, 5), city(CC.xiamen, 5), city(CC.harbin, 4),
    city(CC.dalian, 4), city(CC.ningbo, 4),
  ],
});

// ------------------------------------------------------------------------------------------------ scenario

export const taiwanStrait: Scenario = {
  id: 'taiwan-strait',
  type: 'real',
  year: 2030,
  title: L('Taiwan Strait', 'Taiwanstraße', 'Tajvani-szoros'),
  summary: L(
    'A blockade of Taiwan turns into a naval battle, then a nuclear war across the Pacific: about 700 warheads in eight hours, from Fujian and Guam to the cities of China and the United States.',
    'Eine Blockade Taiwans wird zur Seeschlacht und dann zum Atomkrieg über den Pazifik: rund 700 Sprengköpfe in acht Stunden, von Fujian und Guam bis zu den Städten Chinas und der Vereinigten Staaten.',
    'Tajvan blokádjából tengeri csata, majd a Csendes-óceánon átívelő atomháború lesz: mintegy 700 robbanófej nyolc óra alatt, Fucsientől és Guamtól Kína és az Egyesült Államok városaiig.',
  ),
  startUtc: '2030-10-11T22:00:00Z',
  durationSec: 8 * H,
  seed: 2030,
  actors: [
    { id: 'china', name: L('China', 'China', 'Kína'), color: [235, 84, 60], countries: ['CHN'], warheads: ARSENALS.china },
    { id: 'usa', name: L('United States', 'Vereinigte Staaten', 'Egyesült Államok'), color: [110, 170, 255], countries: ['USA'], warheads: ARSENALS.usa },
  ],
  events: [
    // ---- blockade and naval battle
    { kind: 'camera', t: 0, center: [121.5, 24.5], zoom: 5.2, durationSec: 0 },
    {
      kind: 'caption', t: 5, durationSec: 1700,
      text: L(
        'China declares a "customs quarantine" around Taiwan. Naval and coast-guard ships stop and board merchant vessels bound for the island.',
        'China verhängt eine „Zollquarantäne“ um Taiwan. Marine- und Küstenwachschiffe stoppen und durchsuchen Handelsschiffe auf dem Weg zur Insel.',
        'Kína „vámkarantént” hirdet Tajvan körül. A haditengerészet és a parti őrség hajói feltartóztatják és átvizsgálják a sziget felé tartó kereskedelmi hajókat.',
      ),
    },
    { kind: 'defcon', t: 10, level: 4 },
    {
      kind: 'log', t: 1800, severity: 'warn',
      text: L(
        'A US carrier strike group moves east of Taiwan to escort a convoy.',
        'Ein US-Flugzeugträgerverband verlegt östlich von Taiwan, um einen Konvoi zu begleiten.',
        'Egy amerikai repülőgép-hordozó kötelék Tajvantól keletre vonul, hogy egy konvojt kísérjen.',
      ),
    },
    { kind: 'camera', t: 1 * H - 30, center: [123.5, 23.8], zoom: 5.6, durationSec: 3 },
    { kind: 'defcon', t: 1 * H, level: 3 },
    {
      kind: 'caption', t: 1 * H, durationSec: 1700,
      text: L(
        'Chinese anti-ship missiles strike the carrier group. The carrier is hit and burning. Thousands of sailors are killed. The weapons are conventional.',
        'Chinesische Seezielflugkörper treffen den Trägerverband. Der Flugzeugträger brennt. Tausende Seeleute kommen ums Leben. Die Waffen sind konventionell.',
        'Kínai hajó elleni rakéták csapnak le a hordozó kötelékre. A repülőgép-hordozót találat éri, és lángokban áll. Matrózok ezrei vesztik életüket. A fegyverek hagyományosak.',
      ),
    },
    {
      kind: 'log', t: 1.5 * H, severity: 'warn',
      text: L(
        'US aircraft and submarines strike Chinese missile launchers and ships with conventional weapons.',
        'US-Flugzeuge und U-Boote greifen chinesische Raketenstartanlagen und Schiffe mit konventionellen Waffen an.',
        'Amerikai repülőgépek és tengeralattjárók hagyományos fegyverekkel támadják a kínai rakétaindítókat és hajókat.',
      ),
    },
    { kind: 'defcon', t: 2 * H, level: 2 },
    {
      kind: 'log', t: 2 * H, severity: 'critical',
      text: L(
        'Beijing warns that strikes on the Chinese mainland will be met with "all necessary means".',
        'Peking warnt, Angriffe auf das chinesische Festland würden mit „allen notwendigen Mitteln“ beantwortet.',
        'Peking figyelmeztet: a kínai szárazföld elleni csapásokra „minden szükséges eszközzel” válaszol.',
      ),
    },

    // ---- Guam
    { kind: 'camera', t: 2.5 * H - 30, center: [133, 20], zoom: 3.6, durationSec: 4 },
    {
      kind: 'caption', t: 2.5 * H, durationSec: 2400,
      text: L(
        'Two intermediate-range missiles leave southern China for Guam, 3,000 kilometres away. Each carries a 200-kiloton warhead.',
        'Zwei Mittelstreckenraketen starten aus Südchina in Richtung Guam, 3000 Kilometer entfernt. Jede trägt einen Sprengkopf von 200 Kilotonnen.',
        'Két közepes hatótávolságú rakéta indul Dél-Kínából a 3000 kilométerre fekvő Guam felé. Mindegyik 200 kilotonnás robbanófejet hordoz.',
      ),
    },
    ...guam,
    {
      kind: 'log', t: 2.5 * H + 1500, severity: 'critical',
      text: L(
        'Contact with Andersen Air Force Base and the naval base on Guam lost.',
        'Verbindung zum Luftwaffenstützpunkt Andersen und zum Marinestützpunkt auf Guam abgebrochen.',
        'Megszakadt a kapcsolat a guami Andersen légitámaszponttal és a haditengerészeti bázissal.',
      ),
    },
    { kind: 'defcon', t: 2.9 * H, level: 1 },

    // ---- US strikes on the mainland
    { kind: 'camera', t: 3.2 * H - 30, center: [118.8, 26.8], zoom: 5.4, durationSec: 4 },
    {
      kind: 'caption', t: 3.2 * H, durationSec: 2400,
      text: L(
        'The United States answers with submarine-launched warheads on the air, naval and missile bases of Fujian and Zhejiang. Many lie close to cities.',
        'Die Vereinigten Staaten antworten mit von U-Booten gestarteten Sprengköpfen auf die Luftwaffen-, Marine- und Raketenbasen in Fujian und Zhejiang. Viele liegen nahe an Städten.',
        'Az Egyesült Államok tengeralattjáróról indított robbanófejekkel válaszol Fucsien és Csöcsiang légi, haditengerészeti és rakétabázisaira. Sok közülük városok közelében fekszik.',
      ),
    },
    ...usTheatre,
    {
      kind: 'log', t: 3.6 * H, severity: 'warn',
      text: L(
        'Missile bases in the mountains are struck with surface bursts. Fallout drifts over Fujian and Jiangxi.',
        'Raketenbasen in den Bergen werden mit Bodendetonationen getroffen. Fallout zieht über Fujian und Jiangxi.',
        'A hegyekben fekvő rakétabázisokat földfelszíni robbanások érik. A radioaktív csapadék Fucsien és Csianghszi fölé sodródik.',
      ),
    },

    // ---- across the Pacific
    { kind: 'camera', t: 4.0 * H - 30, center: [-175, 38], zoom: 1.8, durationSec: 5 },
    {
      kind: 'caption', t: 4.0 * H, durationSec: 2400,
      text: L(
        'Chinese missiles strike US bases in Japan and across the Pacific. Intercontinental missiles cross the ocean towards the West Coast; the flight takes about half an hour.',
        'Chinesische Raketen treffen US-Stützpunkte in Japan und im ganzen Pazifik. Interkontinentalraketen überqueren den Ozean in Richtung Westküste; der Flug dauert etwa eine halbe Stunde.',
        'Kínai rakéták csapnak le amerikai bázisokra Japánban és a Csendes-óceán térségében. Interkontinentális rakéták szelik át az óceánt a nyugati part felé; a repülés nagyjából fél óráig tart.',
      ),
    },
    ...chinaBases,
    {
      kind: 'log', t: 4.6 * H, severity: 'critical',
      text: L(
        'Detonations at Pearl Harbor, Puget Sound and San Diego.',
        'Detonationen in Pearl Harbor, am Puget Sound und in San Diego.',
        'Robbanások Pearl Harborban, a Puget Soundnál és San Diegóban.',
      ),
    },
    {
      kind: 'caption', t: 5.0 * H, durationSec: 2400,
      text: L(
        "US missiles and submarines strike China's missile fields in the western deserts, its submarine base on Hainan and the command centres around Beijing.",
        'US-Raketen und U-Boote greifen Chinas Raketenfelder in den westlichen Wüsten, seinen U-Boot-Stützpunkt auf Hainan und die Kommandozentralen um Peking an.',
        'Amerikai rakéták és tengeralattjárók csapást mérnek Kína nyugati sivatagi rakétamezőire, a hajnani tengeralattjáró-bázisra és a Peking környéki vezetési központokra.',
      ),
    },
    ...usStrategicWave,

    // ---- cities
    {
      kind: 'caption', t: 5.8 * H, durationSec: 2700,
      text: L(
        'Believing its remaining forces are about to be destroyed, China launches at American cities. The United States answers against Chinese cities.',
        'Im Glauben, seine verbliebenen Kräfte stünden vor der Vernichtung, startet China gegen amerikanische Städte. Die Vereinigten Staaten antworten gegen chinesische Städte.',
        'Kína abban a hitben, hogy megmaradt erőit hamarosan megsemmisítik, amerikai városok ellen indít. Az Egyesült Államok kínai városok ellen válaszol.',
      ),
    },
    ...chinaCities,
    ...usCities,
    { kind: 'camera', t: 6.2 * H, center: [115.5, 31.0], zoom: 4.2, durationSec: 5 },
    {
      kind: 'caption', t: 6.5 * H, durationSec: 2400,
      text: L(
        "China's coastal cities are among the most densely populated places on Earth. Shanghai, Guangzhou and Shenzhen are struck within minutes of each other.",
        'Chinas Küstenstädte gehören zu den am dichtesten besiedelten Orten der Erde. Shanghai, Guangzhou und Shenzhen werden binnen Minuten getroffen.',
        'Kína tengerparti városai a Föld legsűrűbben lakott helyei közé tartoznak. Sanghajt, Kantont és Sencsent perceken belül találat éri.',
      ),
    },
    { kind: 'camera', t: 7.0 * H, center: [-178, 35], zoom: 1.7, durationSec: 6 },
    {
      kind: 'log', t: 7.0 * H, severity: 'info',
      text: L('No further launches detected.', 'Keine weiteren Starts registriert.', 'További indítást nem észleltek.'),
    },
    {
      kind: 'caption', t: 7.2 * H, durationSec: 2800,
      text: L(
        'Taiwan, the cause of the war, was not struck by a single nuclear weapon. Its trade and its imports of food and fuel have stopped, and the region around it lies in ruins.',
        'Taiwan, um das der Krieg geführt wurde, wurde von keiner einzigen Atomwaffe getroffen. Sein Handel und seine Importe von Lebensmitteln und Treibstoff sind zum Erliegen gekommen, und die Region um die Insel liegt in Trümmern.',
        'Tajvant, a háború okát, egyetlen atomfegyver sem érte. Kereskedelme, élelmiszer- és üzemanyag-behozatala azonban leállt, a környező térség pedig romokban hever.',
      ),
    },
  ],
};
