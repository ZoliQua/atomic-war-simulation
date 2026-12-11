// Crisis: Taiwan Strait, 2030 (Mode A scenario `taiwan-strait`). A "customs quarantine" has become a naval war;
// the viewer decides for the United States or China. Postures follow public sources (FAS arsenal estimates; the US
// Nuclear Posture Review; the US Department of Defense "China Military Power Report"); targets are generic site
// descriptions, not war plans.
import { ARSENALS } from '../../scenarios/arsenals';
import { L } from '../../scenarios/build';
import { LAUNCH, PATROL, CN_SITE, US_SITE, type Place } from '../../scenarios/places';
import { taiwanStrait } from '../../scenarios/taiwan-strait';
import type { LngLat } from '../../sim/geo';
import type { ScenarioEvent } from '../../sim/types';
import { fullStrikePlan } from '../strikes';
import type { Crisis, CrisisSide, CrisisSite } from '../types';

/** Silo fields burst on the surface (hardened targets); everything else is hit by an air burst. */
const site = (id: string, place: Place, silo = false): CrisisSite => ({ id, place, burst: silo ? 'surface' : 'air' });

/** Chinese military sites that the United States could hold at risk: air bases and ports opposite Taiwan, missile bases, silo fields. */
const CHINESE_SITES: CrisisSite[] = [
  site('longtian', CN_SITE.longtianAir),
  site('huian', CN_SITE.huianAir),
  site('zhangzhou', CN_SITE.zhangzhouAir),
  site('luqiao', CN_SITE.luqiaoAir),
  site('quzhou', CN_SITE.quzhouAir),
  site('shuimen', CN_SITE.shuimenAir),
  site('ningbo', CN_SITE.ningboNaval),
  site('zhoushan', CN_SITE.zhoushanNaval),
  site('xiamen', CN_SITE.xiamenNaval),
  site('shangrao', CN_SITE.shangraoMissile),
  site('yongan', CN_SITE.yonganMissile),
  site('ganzhou', CN_SITE.ganzhouMissile),
  site('meizhou', CN_SITE.meizhouMissile),
  site('jinhua', CN_SITE.jinhuaMissile),
  site('yumen', CN_SITE.yumenIcbm, true),
  site('hami', CN_SITE.hamiIcbm, true),
];

/** US military sites that China could hold at risk: Guam, Hawaii, Alaska, and West Coast bases (all US territory). */
const US_SITES: CrisisSite[] = [
  site('andersen', US_SITE.andersenAir),
  site('guam-naval', US_SITE.guamNaval),
  site('pearl-harbor', US_SITE.pearlHarborNaval),
  site('elmendorf', US_SITE.elmendorfAir),
  site('bangor', US_SITE.bangorSsbn),
  site('lewis-mcchord', US_SITE.lewisMcChordAir),
  site('travis', US_SITE.travisAir),
  site('beale', US_SITE.bealeRadar),
  site('vandenberg', US_SITE.vandenbergAir),
  site('san-diego', US_SITE.sanDiegoNaval),
  site('minot-icbm', US_SITE.minotIcbm, true),
  site('malmstrom', US_SITE.malmstromIcbm, true),
];

const USA_DEMO: LngLat = [-150.0, 34.0];

const usa: CrisisSide = {
  actor: { id: 'usa', name: L('United States', 'Vereinigte Staaten', 'Egyesült Államok'), color: [110, 170, 255], countries: ['USA'], warheads: ARSENALS.usa },
  targets: CHINESE_SITES,
  weapons: [
    // Minuteman III class from three silo fields; W87 and W78 yields (FAS).
    { id: 'icbm', kind: 'missile', maxRangeKm: 13000, yields: [300, 335], from: [LAUNCH.usMontana, LAUNCH.usNorthDakota, LAUNCH.usWyoming] },
    // Trident II class from the Philippine Sea and the North Pacific; includes the 8 kt low-yield W76-2 (FAS, 2020 deployment).
    { id: 'slbm', kind: 'slbm', maxRangeKm: 12000, yields: [8, 90, 455], from: [PATROL.usPhilippineSea, PATROL.usPacific] },
  ],
  // Open North Pacific between Hawaii and California: open ocean, uninhabited, off the US coast.
  demoSite: USA_DEMO,
  doctrine: {
    // 3 (limited): nuclear use only in "extreme circumstances" (2022 Nuclear Posture Review), but with limited options for a regional war.
    nuclearThreshold: 3,
    // 1: declared policy is to answer a nuclear attack with a stronger response.
    proportionality: 1,
    // 0.4: ICBMs stay ready to launch on warning, but the Pacific theatre gives longer warning than a strike over the pole.
    launchOnWarning: 0.4,
    // 0.4: crisis channels with Beijing are limited, so de-escalation is a moderate preference (DoD and CSIS public analyses).
    deescalation: 0.4,
    // 0.1: no declared interest in opening a nuclear exchange; the war has been conventional so far.
    initiative: 0.1,
    // 300 s: a presidential decision during an ongoing war, with the national security staff already convened.
    reactionSec: 300,
  },
  fullStrike: fullStrikePlan(taiwanStrait, 'usa', USA_DEMO),
};

const CHINA_DEMO: LngLat = [88.7, 40.5];

const china: CrisisSide = {
  actor: { id: 'china', name: L('China', 'China', 'Kína'), color: [235, 84, 60], countries: ['CHN'], warheads: ARSENALS.china },
  targets: US_SITES,
  weapons: [
    // DF-26 class intermediate-range missile (about 4,000 km) from the south-east coast; reaches Guam (FAS, DoD).
    { id: 'df26', kind: 'missile', maxRangeKm: 4000, yields: [200, 250], from: [LAUNCH.cnShangrao, LAUNCH.cnYongan, LAUNCH.cnGanzhou] },
    // DF-31 / DF-41 class intercontinental missiles from the northern and western fields; the larger yield is the DF-5 class (FAS).
    { id: 'icbm', kind: 'missile', maxRangeKm: 13000, yields: [250, 300, 3000], from: [LAUNCH.cnYumen, LAUNCH.cnHami, LAUNCH.cnOrdos, LAUNCH.cnLuoyang] },
    // JL-2 / JL-3 class sea-launched missile from the western Pacific (FAS).
    { id: 'slbm', kind: 'slbm', maxRangeKm: 10000, yields: [250], from: [PATROL.cnWesternPacific] },
  ],
  // Lop Nur basin in Xinjiang: uninhabited desert, close to the former test site.
  demoSite: CHINA_DEMO,
  doctrine: {
    // 3 (limited): declared no first use, so China stays below the nuclear line until struck.
    nuclearThreshold: 3,
    // 0: a "lean and effective" force of limited size; the stated aim is a retaliation that is credible, not larger than the attack (DoD China Military Power Report).
    proportionality: 0,
    // 0.3: the DoD reports a move toward "early warning counterstrike" readiness, still short of a standing launch-on-warning.
    launchOnWarning: 0.3,
    // 0.35: crisis communication with Washington is thin, which lowers the weight on de-escalation.
    deescalation: 0.35,
    // 0.15: no-first-use pledge; Mode A has the war widening through conventional strikes first.
    initiative: 0.15,
    // 420 s: the Central Military Commission chain is centralised and slower to convene than a compact command.
    reactionSec: 420,
  },
  fullStrike: fullStrikePlan(taiwanStrait, 'china', CHINA_DEMO),
};

export const taiwanStraitCrisis: Crisis = {
  id: 'taiwan-strait',
  scenarioId: 'taiwan-strait',
  seed: 20301011,
  startUtc: '2030-10-11T22:00:00Z',
  maxDurationSec: 9 * 3600,
  quietSec: 1800,
  firstDecisionT: 600,
  title: L('Taiwan Strait', 'Taiwanstraße', 'Tajvani-szoros'),
  summary: L(
    'A blockade of Taiwan has become a naval war between two nuclear powers. The decisions that follow are yours.',
    'Aus einer Blockade Taiwans ist ein Seekrieg zwischen zwei Atommächten geworden. Die folgenden Entscheidungen liegen bei Ihnen.',
    'Tajvan blokádjából tengeri háború lett két atomhatalom között. A következő döntések az Öné.',
  ),
  firstPrompt: (sideId) =>
    sideId === 'china'
      ? L(
          'American strikes have hit missile launchers and ships on your coast. Your commanders ask whether the Rocket Force should go on alert.',
          'Amerikanische Angriffe haben Raketenstartanlagen und Schiffe an Ihrer Küste getroffen. Ihre Kommandeure fragen, ob die Raketentruppe in Alarmbereitschaft versetzt werden soll.',
          'Amerikai csapások érték a partvidéke rakétaindítóit és hajóit. Parancsnokai azt kérdezik, riadóztassák-e a rakétaerőket.',
        )
      : L(
          'A carrier is lost with thousands of sailors, and Beijing threatens "all necessary means". Your advisers ask whether strategic forces should go on alert.',
          'Ein Flugzeugträger ist mit tausenden Seeleuten verloren, und Peking droht mit „allen notwendigen Mitteln“. Ihre Berater fragen, ob die strategischen Streitkräfte in Alarmbereitschaft versetzt werden sollen.',
          'Egy repülőgép-hordozó több ezer matrózzal elveszett, Peking pedig „minden szükséges eszközzel” fenyeget. Tanácsadói azt kérdezik, riadóztassák-e a stratégiai erőket.',
        ),
  opening: (sideId): ScenarioEvent[] => {
    const chinese = sideId === 'china';
    return [
      { kind: 'camera', t: 0, center: [123.0, 24.5], zoom: 4.8, durationSec: 0 },
      {
        kind: 'caption', t: 20, durationSec: 400,
        text: L(
          'The Taiwan Strait, dawn. A "customs quarantine" has turned into open fighting: anti-ship missiles have hit a US carrier group, and thousands of sailors are dead. The weapons are conventional.',
          'Die Taiwanstraße, Morgendämmerung. Aus einer „Zollquarantäne“ sind offene Kämpfe geworden: Seezielflugkörper haben einen US-Trägerverband getroffen, tausende Seeleute sind tot. Die Waffen sind konventionell.',
          'A Tajvani-szoros, hajnal. A „vámkarantén” nyílt harcokká vált: hajó elleni rakéták találták el egy amerikai hordozókötelék egységeit, matrózok ezrei haltak meg. A fegyverek hagyományosak.',
        ),
      },
      { kind: 'defcon', t: 200, level: 3 },
      {
        kind: 'log', t: 380, severity: 'warn',
        text: chinese
          ? L(
              'US aircraft and submarines strike missile launchers and ships on the Chinese coast with conventional weapons.',
              'US-Flugzeuge und U-Boote greifen Raketenstartanlagen und Schiffe an der chinesischen Küste mit konventionellen Waffen an.',
              'Amerikai repülőgépek és tengeralattjárók hagyományos fegyverekkel támadják a kínai partvidék rakétaindítóit és hajóit.',
            )
          : L(
              'The US answers with conventional strikes on Chinese missile launchers and ships.',
              'Die USA antworten mit konventionellen Angriffen auf chinesische Raketenstartanlagen und Schiffe.',
              'Az Egyesült Államok hagyományos csapásokkal válaszol a kínai rakétaindítókra és hajókra.',
            ),
      },
      {
        kind: 'log', t: 500, severity: 'critical',
        text: L(
          'Beijing warns that strikes on the Chinese mainland will be met with "all necessary means".',
          'Peking warnt, Angriffe auf das chinesische Festland würden mit „allen notwendigen Mitteln“ beantwortet.',
          'Peking figyelmeztet: a kínai szárazföld elleni csapásokra „minden szükséges eszközzel” válaszol.',
        ),
      },
      { kind: 'defcon', t: 560, level: 2 },
    ];
  },
  sides: [usa, china],
};
