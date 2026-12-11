// Crisis: NATO-Russia, 2028 (Mode A scenario `nato-russia`). A conventional war in the Baltic region is going badly
// for Russia; the viewer decides for Russia or for NATO, which is represented by the `usa` actor. Postures follow
// public sources (FAS arsenal estimates; Russia's 2020 "Basic Principles" and 2024 doctrine; the US Nuclear Posture
// Review); targets are generic site descriptions, not war plans.
import { ARSENALS } from '../../scenarios/arsenals';
import { L } from '../../scenarios/build';
import { natoRussia } from '../../scenarios/nato-russia';
import { EU_SITE, LAUNCH, PATROL, RU_SITE, type Place } from '../../scenarios/places';
import type { LngLat } from '../../sim/geo';
import type { ScenarioEvent } from '../../sim/types';
import { fullStrikePlan } from '../strikes';
import type { Crisis, CrisisSide, CrisisSite } from '../types';

/** Silo fields burst on the surface (hardened targets); everything else is hit by an air burst. */
const site = (id: string, place: Place, silo = false): CrisisSite => ({ id, place, burst: silo ? 'surface' : 'air' });

/** Russian and Belarusian military sites that NATO could hold at risk: the Kaliningrad enclave, the western approaches, a silo field, the Arctic fleet and bomber bases. */
const RUSSIAN_SITES: CrisisSite[] = [
  site('baltiysk', RU_SITE.baltiyskNaval),
  site('chkalovsk', RU_SITE.chkalovskAir),
  site('gusev', RU_SITE.gusevGarrison),
  site('chernyakhovsk', RU_SITE.kaliningradArmour),
  site('pskov', RU_SITE.pskovGarrison),
  site('luga', RU_SITE.lugaMissile),
  site('smolensk', RU_SITE.smolenskGarrison),
  site('bryansk', RU_SITE.bryanskGarrison),
  site('lida', RU_SITE.lidaAir),
  site('baranovichi', RU_SITE.baranovichiAir),
  site('grodno', RU_SITE.grodnoArmour),
  site('shaykovka', RU_SITE.shaykovkaBomber),
  site('engels', RU_SITE.engelsBomber),
  site('olenya', RU_SITE.olenyaBomber),
  site('severomorsk', RU_SITE.severomorskNaval),
  site('gadzhiyevo', RU_SITE.gadzhiyevoSsbn),
  site('kozelsk', RU_SITE.kozelskIcbm, true),
];

/** NATO military sites that Russia could hold at risk: Poland and the Baltic states, air bases and missile defence in Germany and Britain, the nuclear submarine bases. */
const NATO_SITES: CrisisSite[] = [
  site('suwalki', EU_SITE.suwalkiArmour),
  site('orzysz', EU_SITE.orzyszArmour),
  site('elblag', EU_SITE.elblagGarrison),
  site('redzikowo', EU_SITE.redzikowoDefence),
  site('powidz', EU_SITE.powidzAir),
  site('lask', EU_SITE.laskAir),
  site('rzeszow', EU_SITE.rzeszowAir),
  site('siauliai', EU_SITE.siauliaiAir),
  site('rukla', EU_SITE.ruklaGarrison),
  site('lielvarde', EU_SITE.lielvardeAir),
  site('adazi', EU_SITE.adaziGarrison),
  site('amari', EU_SITE.amariAir),
  site('tapa', EU_SITE.tapaGarrison),
  site('ramstein', EU_SITE.ramsteinAir),
  site('lakenheath', EU_SITE.lakenheathAir),
  site('faslane', EU_SITE.faslaneSsbn),
  site('ile-longue', EU_SITE.ileLongueSsbn),
];

const USA_DEMO: LngLat = [-30.0, 56.0];

const usa: CrisisSide = {
  actor: { id: 'usa', name: L('NATO (United States)', 'NATO (Vereinigte Staaten)', 'NATO (Egyesült Államok)'), color: [110, 170, 255], countries: ['USA'], warheads: ARSENALS.usa },
  targets: RUSSIAN_SITES,
  weapons: [
    // Minuteman III class from three silo fields; W87 and W78 yields (FAS).
    { id: 'icbm', kind: 'missile', maxRangeKm: 13000, yields: [300, 335], from: [LAUNCH.usMontana, LAUNCH.usNorthDakota, LAUNCH.usWyoming] },
    // Trident II class from the Atlantic and Norwegian Sea; includes the 8 kt low-yield W76-2 (FAS, 2020 deployment).
    { id: 'slbm', kind: 'slbm', maxRangeKm: 12000, yields: [8, 90, 455], from: [PATROL.usAtlantic, PATROL.usNorwegianSea, PATROL.usPacific] },
    // B61 gravity bombs on dual-capable fighters in Germany, Italy and Britain; combat radius of about 1,500 km (FAS).
    { id: 'b61', kind: 'bomber', maxRangeKm: 1500, yields: [10, 50, 170], from: [LAUNCH.usEuropeAir, LAUNCH.usItalyAir, LAUNCH.ukLakenheathAir] },
  ],
  // North Atlantic south-west of Iceland: open ocean, uninhabited, in the alliance's rear area.
  demoSite: USA_DEMO,
  doctrine: {
    // 3 (limited): the alliance keeps nuclear use for "extreme circumstances" but holds limited options in Europe (2022 Nuclear Posture Review, NATO Strategic Concept 2022).
    nuclearThreshold: 3,
    // 1: NATO's stated posture is to answer at least in kind, and in the alliance's own words to impose costs the adversary cannot accept.
    proportionality: 1,
    // 0.4: US ICBMs stay ready to launch on warning, but a theatre weapon in Europe is a political decision of the whole alliance.
    launchOnWarning: 0.4,
    // 0.4: an alliance of many governments pulls toward de-escalation, with the stated aim of ending the war on its own terms.
    deescalation: 0.4,
    // 0.1: NATO has no declared interest in first use; the conventional fight is going its way.
    initiative: 0.1,
    // 360 s: a decision that has to be coordinated with allies as well as the president's own staff.
    reactionSec: 360,
  },
  fullStrike: fullStrikePlan(natoRussia, 'usa', USA_DEMO),
};

const RUSSIA_DEMO: LngLat = [19.0, 56.2];

const russia: CrisisSide = {
  actor: { id: 'russia', name: L('Russia', 'Russland', 'Oroszország'), color: [235, 84, 60], countries: ['RUS', 'BLR'], warheads: ARSENALS.russia },
  targets: NATO_SITES,
  weapons: [
    // Iskander class short-range missile (about 500 km) from Kaliningrad, Belarus, Leningrad, Bryansk and Kursk; low yields (FAS).
    { id: 'iskander', kind: 'missile', maxRangeKm: 500, yields: [10, 50], from: [LAUNCH.ruKaliningrad, LAUNCH.ruBelarus, LAUNCH.ruLuga, LAUNCH.ruBryansk, LAUNCH.ruKursk] },
    // Kh-101 class air-launched cruise missile (about 5,000 km) from bombers over the Norwegian Sea (FAS).
    { id: 'kh101', kind: 'cruise', maxRangeKm: 5000, yields: [200, 450], from: [LAUNCH.ruBomberNorwegianSea] },
    // Silo and road-mobile ICBMs from eight deployment areas; yields of RS-24/RS-28-class warheads (FAS, rounded).
    {
      id: 'icbm', kind: 'missile', maxRangeKm: 12000, yields: [150, 500, 800],
      from: [LAUNCH.ruKozelsk, LAUNCH.ruTatishchevo, LAUNCH.ruDombarovsky, LAUNCH.ruUzhur, LAUNCH.ruTeykovo, LAUNCH.ruYoshkarOla, LAUNCH.ruNovosibirsk, LAUNCH.ruIrkutsk],
    },
    // Bulava / Sineva class from the Barents and Okhotsk Seas.
    { id: 'slbm', kind: 'slbm', maxRangeKm: 8300, yields: [100, 455], from: [PATROL.ruBarentsSea, PATROL.ruOkhotsk] },
  ],
  // Baltic Sea west of Liepaja, off the Kaliningrad coast: open water, uninhabited; the spot Mode A uses for the warning shot.
  demoSite: RUSSIA_DEMO,
  doctrine: {
    // 2 (demonstration): the 2020 and 2024 doctrine texts allow nuclear use when conventional attack threatens the existence of the state, and the "escalate to de-escalate" debate points to an early warning shot.
    nuclearThreshold: 2,
    // 1: Russia's stated approach is to answer an attack with at least equal force.
    proportionality: 1,
    // 0.6: a declared "reciprocal counter-strike" on warning of missile attack.
    launchOnWarning: 0.6,
    // 0.25: public statements stress de-escalation, but the stakes of losing the war weigh against it.
    deescalation: 0.25,
    // 0.25: a state that is losing conventionally has the strongest incentive to move first (public war-game analyses).
    initiative: 0.25,
    // 240 s: a short, centralised chain; theatre weapons are already near the front.
    reactionSec: 240,
  },
  fullStrike: fullStrikePlan(natoRussia, 'russia', RUSSIA_DEMO),
};

export const natoRussiaCrisis: Crisis = {
  id: 'nato-russia',
  scenarioId: 'nato-russia',
  seed: 20280217,
  startUtc: '2028-02-17T21:00:00Z',
  maxDurationSec: 10 * 3600,
  quietSec: 1800,
  firstDecisionT: 600,
  title: L('NATO and Russia', 'NATO und Russland', 'NATO és Oroszország'),
  summary: L(
    'A conventional war in the Baltic region is going badly for Russia. The decisions that follow are yours.',
    'Ein konventioneller Krieg im Ostseeraum verläuft für Russland schlecht. Die folgenden Entscheidungen liegen bei Ihnen.',
    'A balti térség hagyományos háborúja rosszul alakul Oroszország számára. A következő döntések az Öné.',
  ),
  firstPrompt: (sideId) =>
    sideId === 'russia'
      ? L(
          'Kaliningrad is cut off and your conventional forces are losing the war. Your generals propose a tactical nuclear weapon to halt the advance. How do you respond?',
          'Kaliningrad ist abgeschnitten, und Ihre konventionellen Streitkräfte verlieren den Krieg. Ihre Generäle schlagen eine taktische Atomwaffe vor, um den Vormarsch zu stoppen. Wie reagieren Sie?',
          'Kalinyingrádot elvágták, hagyományos erői pedig vesztésre állnak. Tábornokai taktikai atomfegyver bevetését javasolják az előrenyomulás megállítására. Hogyan válaszol?',
        )
      : L(
          'Russian units in Kaliningrad have received nuclear warheads, and Moscow warns that the survival of the state is at stake. Your allies ask how NATO will answer if one is used. How do you respond?',
          'Russische Einheiten in Kaliningrad haben nukleare Sprengköpfe erhalten, und Moskau warnt, das Überleben des Staates stehe auf dem Spiel. Ihre Verbündeten fragen, wie die NATO bei einem Einsatz antworten wird. Wie reagieren Sie?',
          'A kalinyingrádi orosz egységek nukleáris robbanófejeket kaptak, Moszkva pedig figyelmeztet: az állam fennmaradása a tét. Szövetségesei azt kérdezik, hogyan válaszol a NATO, ha bevetnek egyet. Hogyan válaszol?',
        ),
  opening: (sideId): ScenarioEvent[] => {
    const russian = sideId === 'russia';
    return [
      { kind: 'camera', t: 0, center: [22.5, 55.5], zoom: 5.0, durationSec: 0 },
      { kind: 'defcon', t: 10, level: 3 },
      {
        kind: 'caption', t: 20, durationSec: 400,
        text: L(
          'The Baltic region, night. A war that began with a collision between two aircraft has spread to Lithuania and Latvia, and the Russian advance has been stopped.',
          'Der Ostseeraum, Nacht. Ein Krieg, der mit dem Zusammenstoß zweier Flugzeuge begann, hat sich auf Litauen und Lettland ausgeweitet, und der russische Vormarsch ist gestoppt.',
          'A balti térség, éjszaka. A két repülőgép összeütközésével kezdődött háború átterjedt Litvániára és Lettországra, az orosz előrenyomulást pedig megállították.',
        ),
      },
      {
        kind: 'log', t: 300, severity: 'warn',
        text: russian
          ? L(
              'NATO reinforcements are advancing. Russian forces in Kaliningrad are cut off from the rest of the country.',
              'NATO-Verstärkungen rücken vor. Die russischen Truppen in Kaliningrad sind vom Rest des Landes abgeschnitten.',
              'A NATO-erősítések előrenyomulnak. A kalinyingrádi orosz erőket elvágták az ország többi részétől.',
            )
          : L(
              'NATO reinforcements are advancing and have cut off Russian forces in Kaliningrad.',
              'NATO-Verstärkungen rücken vor und haben die russischen Truppen in Kaliningrad abgeschnitten.',
              'A NATO-erősítések előrenyomulnak, és elvágták a kalinyingrádi orosz erőket.',
            ),
      },
      {
        kind: 'log', t: 460, severity: 'critical',
        text: L(
          'Moscow warns that the survival of the state is at stake. Russian short-range missile units in Kaliningrad receive nuclear warheads.',
          'Moskau warnt, das Überleben des Staates stehe auf dem Spiel. Russische Kurzstreckenraketen-Einheiten in Kaliningrad erhalten nukleare Sprengköpfe.',
          'Moszkva figyelmeztet: az állam fennmaradása a tét. A kalinyingrádi orosz rövid hatótávolságú rakétaegységek nukleáris robbanófejeket kapnak.',
        ),
      },
      { kind: 'defcon', t: 540, level: 2 },
    ];
  },
  sides: [usa, russia],
};
