// Crisis: India-Pakistan, 2027 (Mode A scenario `india-pakistan`). A mass-casualty attack in Kashmir; the viewer
// decides for one of the two states. Postures follow public sources (FAS arsenal estimates; each state's declared
// doctrine); targets are generic site descriptions, not war plans.
import { ARSENALS } from '../../scenarios/arsenals';
import { L } from '../../scenarios/build';
import { indiaPakistan } from '../../scenarios/india-pakistan';
import { LAUNCH, PATROL, SITE, type Place } from '../../scenarios/places';
import type { LngLat } from '../../sim/geo';
import type { ScenarioEvent } from '../../sim/types';
import { fullStrikePlan } from '../strikes';
import type { Crisis, CrisisSide, CrisisSite } from '../types';

const site = (id: string, place: Place): CrisisSite => ({ id, place, burst: 'air' });

/** Pakistani military sites that India could hold at risk: air bases, nuclear facilities, garrisons, the naval base at Ormara. */
const PAKISTANI_SITES: CrisisSite[] = [
  site('sargodha', SITE.sargodhaAir),
  site('kamra', SITE.kamraAir),
  site('mianwali', SITE.mianwaliAir),
  site('chakwal', SITE.chakwalAir),
  site('shorkot', SITE.shorkotAir),
  site('jacobabad', SITE.jacobabadAir),
  site('karachi-air', SITE.karachiAir),
  site('khushab', SITE.khushabNuclear),
  site('kahuta', SITE.kahutaNuclear),
  site('gujranwala', SITE.gujranwalaGarrison),
  site('sialkot', SITE.sialkotGarrison),
  site('okara', SITE.okaraArmour),
  site('multan', SITE.multanGarrison),
  site('ormara', SITE.ormaraNaval),
];

/** Indian military sites that Pakistan could hold at risk. */
const INDIAN_SITES: CrisisSite[] = [
  site('ambala', SITE.ambalaAir),
  site('adampur', SITE.adampurAir),
  site('pathankot', SITE.pathankotAir),
  site('halwara', SITE.halwaraAir),
  site('bathinda', SITE.bathindaAir),
  site('sirsa', SITE.sirsaAir),
  site('jodhpur-air', SITE.jodhpurAir),
  site('srinagar-air', SITE.srinagarAir),
  site('barmer-air', SITE.barmerAir),
  site('bikaner-air', SITE.bikanerAir),
  site('jalandhar', SITE.jalandharGarrison),
  site('ferozepur', SITE.ferozepurArmour),
  site('ganganagar', SITE.ganganagarArmour),
  site('mathura', SITE.mathuraGarrison),
];

const INDIA_DEMO: LngLat = [68.0, 19.0];

const india: CrisisSide = {
  actor: { id: 'india', name: L('India', 'Indien', 'India'), color: [255, 170, 80], countries: ['IND'], warheads: ARSENALS.india },
  targets: PAKISTANI_SITES,
  weapons: [
    // Prithvi-II class short-range missile (about 350 km) from the Punjab front; low yield (FAS).
    { id: 'prithvi', kind: 'missile', maxRangeKm: 350, yields: [12], from: [LAUNCH.indiaPunjabAir, LAUNCH.indiaNorth] },
    // Agni-II class (about 2,000 km) from the northern and western dispersal areas.
    { id: 'agni', kind: 'missile', maxRangeKm: 2000, yields: [40, 200], from: [LAUNCH.indiaNorth, LAUNCH.indiaWest, LAUNCH.indiaCentral] },
    // K-15 class sea-launched missile (about 700 km) from the Arabian Sea.
    { id: 'k15', kind: 'slbm', maxRangeKm: 700, yields: [12], from: [PATROL.indiaArabianSea] },
  ],
  // Open Arabian Sea off Gujarat: open ocean, uninhabited, off the Indian coast.
  demoSite: INDIA_DEMO,
  doctrine: {
    // 3 (limited): India's 2003 doctrine is no first use, so it does not cross the nuclear line until struck.
    nuclearThreshold: 3,
    // 1: the same doctrine promises "massive" retaliation, stronger than the attack.
    proportionality: 1,
    // 0.15: survivability and a small arsenal weigh against firing on warning; the decision is civilian-controlled.
    launchOnWarning: 0.15,
    // 0.5: a strong tradition of restraint and diplomatic channels in past crises (1999, 2001-02, 2019).
    deescalation: 0.5,
    // 0.1: the no-first-use pledge makes an opening strike unlikely.
    initiative: 0.1,
    // 600 s: a civilian Nuclear Command Authority chain has to be convened.
    reactionSec: 600,
  },
  fullStrike: fullStrikePlan(indiaPakistan, 'india', INDIA_DEMO),
};

const PAKISTAN_DEMO: LngLat = [64.0, 23.0];

const pakistan: CrisisSide = {
  actor: { id: 'pakistan', name: L('Pakistan', 'Pakistan', 'Pakisztán'), color: [235, 84, 60], countries: ['PAK'], warheads: ARSENALS.pakistan },
  targets: INDIAN_SITES,
  weapons: [
    // Nasr class battlefield missile (about 70 km) from forward areas near the Punjab border; very low yield (FAS).
    { id: 'nasr', kind: 'missile', maxRangeKm: 70, yields: [5], from: [LAUNCH.pakistanKasur, LAUNCH.pakistanOkara, LAUNCH.pakistanBahawalnagar, LAUNCH.pakistanMirpurKhas] },
    // Shaheen-II/III class (about 2,500 km) from the north and the Sindh and Balochistan areas.
    { id: 'shaheen', kind: 'missile', maxRangeKm: 2500, yields: [40], from: [LAUNCH.pakistanNorth, LAUNCH.pakistanSindh, LAUNCH.pakistanBalochistan] },
    // Babur class sea-launched cruise missile (about 450 km) from the Arabian Sea.
    { id: 'babur', kind: 'cruise', maxRangeKm: 450, yields: [12], from: [PATROL.pakistanArabianSea] },
  ],
  // Arabian Sea south of the Makran coast: open ocean, uninhabited, off the Pakistani coast.
  demoSite: PAKISTAN_DEMO,
  doctrine: {
    // 2 (demonstration): "full-spectrum deterrence", with an explicit first-use option against a conventional invasion.
    nuclearThreshold: 2,
    // 0: Pakistan answers in kind and keeps the rest in reserve (small arsenal, the Nasr is for the battlefield).
    proportionality: 0,
    // 0.35: a smaller arsenal, with a "use it or lose it" pressure under conventional attack.
    launchOnWarning: 0.35,
    // 0.3: crisis diplomacy exists (2019), but declared policy leans on deterrence by threat.
    deescalation: 0.3,
    // 0.25: the declared first-use posture raises the chance of an early move.
    initiative: 0.25,
    // 300 s: compact command chain and short flight times (about 5-8 minutes to many Indian targets).
    reactionSec: 300,
  },
  fullStrike: fullStrikePlan(indiaPakistan, 'pakistan', PAKISTAN_DEMO),
};

export const indiaPakistanCrisis: Crisis = {
  id: 'india-pakistan',
  scenarioId: 'india-pakistan',
  seed: 20270414,
  startUtc: '2027-04-14T00:30:00Z',
  maxDurationSec: 12 * 3600,
  quietSec: 1800,
  firstDecisionT: 600,
  title: L('India and Pakistan', 'Indien und Pakistan', 'India és Pakisztán'),
  summary: L(
    'After an attack in Kashmir, two nuclear-armed neighbours face each other with minutes to decide.',
    'Nach einem Anschlag in Kaschmir stehen sich zwei Nachbarn mit Atomwaffen gegenüber, mit nur Minuten für Entscheidungen.',
    'Egy kasmíri merénylet után két atomfegyveres szomszéd áll szemben egymással, a döntésre alig pár perc marad.',
  ),
  firstPrompt: (sideId) =>
    sideId === 'pakistan'
      ? L(
          'Indian forces are mobilising along the border. Your generals ask whether your nuclear forces should go on alert.',
          'Indische Truppen sammeln sich an der Grenze. Ihre Generäle fragen, ob die Nuklearstreitkräfte in Alarmbereitschaft versetzt werden sollen.',
          'Az indiai erők a határ mentén vonulnak fel. Tábornokai azt kérdezik, riadóztassák-e a nukleáris erőket.',
        )
      : L(
          'The attack in Kashmir has killed more than 200 people. Your generals ask whether your nuclear forces should go on alert.',
          'Der Anschlag in Kaschmir hat mehr als 200 Menschen getötet. Ihre Generäle fragen, ob die Nuklearstreitkräfte in Alarmbereitschaft versetzt werden sollen.',
          'A kasmíri merénylet több mint 200 ember halálát okozta. Tábornokai azt kérdezik, riadóztassák-e a nukleáris erőket.',
        ),
  opening: (sideId): ScenarioEvent[] => {
    const pak = sideId === 'pakistan';
    return [
      { kind: 'camera', t: 0, center: [72.5, 29.5], zoom: 4.6, durationSec: 0 },
      { kind: 'defcon', t: 10, level: 4 },
      {
        kind: 'caption', t: 20, durationSec: 400,
        text: L(
          'Kashmir, early morning. A coordinated attack kills more than 200 people.',
          'Kaschmir, früher Morgen. Ein koordinierter Anschlag tötet mehr als 200 Menschen.',
          'Kasmír, kora reggel. Egy összehangolt merénylet több mint 200 ember halálát okozza.',
        ),
      },
      {
        kind: 'log', t: 240, severity: 'info',
        text: pak
          ? L(
              'Islamabad denies any involvement and calls for an international investigation.',
              'Islamabad bestreitet jede Beteiligung und fordert eine internationale Untersuchung.',
              'Iszlámábád tagad minden érintettséget, és nemzetközi vizsgálatot követel.',
            )
          : L(
              'New Delhi holds a group based in Pakistan responsible and convenes its security cabinet.',
              'Neu-Delhi macht eine in Pakistan ansässige Gruppe verantwortlich und beruft das Sicherheitskabinett ein.',
              'Újdelhi egy Pakisztánban működő csoportot tesz felelőssé, és összehívja a biztonsági kabinetet.',
            ),
      },
      { kind: 'log', t: 480, severity: 'warn', text: L(
        'Civil airspace over Punjab and Kashmir is closed. Both armies move toward the border.',
        'Der zivile Luftraum über Punjab und Kaschmir wird gesperrt. Beide Armeen rücken zur Grenze vor.',
        'A polgári légteret Pandzsáb és Kasmír felett lezárják. Mindkét hadsereg a határ felé mozdul.',
      ) },
      { kind: 'defcon', t: 540, level: 3 },
    ];
  },
  sides: [india, pakistan],
};
