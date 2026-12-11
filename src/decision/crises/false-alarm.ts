// Crisis: false alarm, 2026 (Mode A scenario `false-alarm`). The viewer's early-warning system reports five incoming
// missiles that do not exist. Postures follow public descriptions of both states' alert practice (UCS and Global Zero on
// "hair-trigger" alert; the 1983 Soviet early-warning incident); targets are generic site descriptions, not war plans.
import { ARSENALS } from '../../scenarios/arsenals';
import { L } from '../../scenarios/build';
import { falseAlarm } from '../../scenarios/false-alarm';
import { LAUNCH, PATROL, RU_SITE, US_SITE, type Place } from '../../scenarios/places';
import type { LngLat } from '../../sim/geo';
import type { ScenarioEvent } from '../../sim/types';
import { fullStrikePlan } from '../strikes';
import type { Crisis, CrisisSide, CrisisSite } from '../types';

/** Silo fields burst on the surface (hardened targets); everything else is hit by an air burst. */
const site = (id: string, place: Place, silo = false): CrisisSite => ({ id, place, burst: silo ? 'surface' : 'air' });

/** Sites in Russia that the United States could hold at risk: silo fields, mobile bases, submarine, bomber and naval bases. */
const RUSSIAN_SITES: CrisisSite[] = [
  site('kozelsk', RU_SITE.kozelskIcbm, true),
  site('tatishchevo', RU_SITE.tatishchevoIcbm, true),
  site('dombarovsky', RU_SITE.dombarovskyIcbm, true),
  site('uzhur', RU_SITE.uzhurIcbm, true),
  site('teykovo', RU_SITE.teykovoIcbm),
  site('novosibirsk', RU_SITE.novosibirskIcbm),
  site('gadzhiyevo', RU_SITE.gadzhiyevoSsbn),
  site('vilyuchinsk', RU_SITE.vilyuchinskSsbn),
  site('severomorsk', RU_SITE.severomorskNaval),
  site('engels', RU_SITE.engelsBomber),
  site('olenya', RU_SITE.olenyaBomber),
  site('shaykovka', RU_SITE.shaykovkaBomber),
  site('baltiysk', RU_SITE.baltiyskNaval),
  site('luga', RU_SITE.lugaMissile),
  site('lipetsk', RU_SITE.lipetskAir),
  site('kursk', RU_SITE.kurskAir),
];

/** Sites in the United States that Russia could hold at risk. */
const US_SITES: CrisisSite[] = [
  site('malmstrom', US_SITE.malmstromIcbm, true),
  site('minot-icbm', US_SITE.minotIcbm, true),
  site('warren', US_SITE.warrenIcbm, true),
  site('barksdale', US_SITE.barksdaleBomber),
  site('whiteman', US_SITE.whitemanBomber),
  site('minot-bomber', US_SITE.minotBomber),
  site('ellsworth', US_SITE.ellsworthBomber),
  site('dyess', US_SITE.dyessBomber),
  site('kings-bay', US_SITE.kingsBaySsbn),
  site('bangor', US_SITE.bangorSsbn),
  site('norfolk', US_SITE.norfolkNaval),
  site('san-diego', US_SITE.sanDiegoNaval),
  site('omaha', US_SITE.omahaCommand),
  site('colorado', US_SITE.coloradoCommand),
  site('vandenberg', US_SITE.vandenbergAir),
  site('beale', US_SITE.bealeRadar),
];

const USA_DEMO: LngLat = [-135.0, 36.0];

const usa: CrisisSide = {
  actor: { id: 'usa', name: L('United States', 'Vereinigte Staaten', 'Egyesült Államok'), color: [110, 170, 255], countries: ['USA'], warheads: ARSENALS.usa },
  targets: RUSSIAN_SITES,
  weapons: [
    // Minuteman III class: three silo fields, intercontinental range; yields of W87/W78-class warheads (FAS).
    { id: 'icbm', kind: 'missile', maxRangeKm: 13000, yields: [300, 475], from: [LAUNCH.usMontana, LAUNCH.usNorthDakota, LAUNCH.usWyoming] },
    // Trident II class from three patrol areas; W76/W88-class yields (FAS).
    { id: 'slbm', kind: 'slbm', maxRangeKm: 12000, yields: [90, 455], from: [PATROL.usAtlantic, PATROL.usNorwegianSea, PATROL.usPacific] },
  ],
  // Open Pacific west of California: open ocean, uninhabited, off the US coast.
  demoSite: USA_DEMO,
  doctrine: {
    // 3 (limited): the US declares nuclear use only in "extreme circumstances" (2022 Nuclear Posture Review) but keeps flexible, limited options.
    nuclearThreshold: 3,
    // 1: Washington's declared policy is to answer a nuclear strike with a stronger one.
    proportionality: 1,
    // 0.5: ICBMs are kept ready to launch on warning of attack (public UCS and Global Zero descriptions); the decision is presidential and takes minutes.
    launchOnWarning: 0.5,
    // 0.4: a standing preference for de-escalation and crisis communication, with the Soviet-era incidents as precedent.
    deescalation: 0.4,
    // 0.1: the US has no declared interest in opening a nuclear exchange.
    initiative: 0.1,
    // 240 s: roughly half of the 10-15 minute window between launch detection and impact for an ICBM strike.
    reactionSec: 240,
  },
  fullStrike: fullStrikePlan(falseAlarm, 'usa', USA_DEMO),
};

const RUSSIA_DEMO: LngLat = [42.0, 73.0];

const russia: CrisisSide = {
  actor: { id: 'russia', name: L('Russia', 'Russland', 'Oroszország'), color: [235, 84, 60], countries: ['RUS'], warheads: ARSENALS.russia },
  targets: US_SITES,
  weapons: [
    // Silo and road-mobile ICBMs from eight deployment areas; yields of RS-24/RS-28-class warheads (FAS, rounded).
    {
      id: 'icbm', kind: 'missile', maxRangeKm: 12000, yields: [150, 500, 800],
      from: [LAUNCH.ruKozelsk, LAUNCH.ruTatishchevo, LAUNCH.ruDombarovsky, LAUNCH.ruUzhur, LAUNCH.ruTeykovo, LAUNCH.ruYoshkarOla, LAUNCH.ruNovosibirsk, LAUNCH.ruIrkutsk],
    },
    // Bulava / Sineva class from the Barents and Okhotsk Seas.
    { id: 'slbm', kind: 'slbm', maxRangeKm: 8300, yields: [100, 455], from: [PATROL.ruBarentsSea, PATROL.ruOkhotsk] },
  ],
  // Open Barents Sea north-east of Murmansk: open ocean, uninhabited, off the Russian coast.
  demoSite: RUSSIA_DEMO,
  doctrine: {
    // 2 (demonstration): the 2020 and 2024 doctrine texts allow nuclear use in response to conventional attacks that threaten the state.
    nuclearThreshold: 2,
    // 1: Russia's stated approach is to answer an attack with at least equal force.
    proportionality: 1,
    // 0.6: a declared "reciprocal counter-strike" on warning of missile attack; the highest of the two postures.
    launchOnWarning: 0.6,
    // 0.4: public statements repeatedly call for de-escalation, and the 1983 incident was resolved by a human decision to wait.
    deescalation: 0.4,
    // 0.1: no declared interest in a first strike on the United States.
    initiative: 0.1,
    // 180 s: the Russian warning-to-launch timeline is shorter, because its early-warning coverage is thinner.
    reactionSec: 180,
  },
  fullStrike: fullStrikePlan(falseAlarm, 'russia', RUSSIA_DEMO),
};

const ALARM = L(
  'The early-warning system reports five missiles on their way to your territory.',
  'Das Frühwarnsystem meldet fünf Raketen im Anflug auf Ihr Staatsgebiet.',
  'A korai előrejelző rendszer öt, az Ön területe felé tartó rakétát jelez.',
);

export const falseAlarmCrisis: Crisis = {
  id: 'false-alarm',
  scenarioId: 'false-alarm',
  seed: 20261103,
  startUtc: '2026-11-03T00:10:00Z',
  maxDurationSec: 8 * 3600,
  quietSec: 1800,
  firstDecisionT: 300,
  title: L('False alarm', 'Fehlalarm', 'Téves riasztás'),
  summary: L(
    'A fault in an early-warning system reports an attack that is not happening. The decisions in the next minutes are yours.',
    'Ein Fehler in einem Frühwarnsystem meldet einen Angriff, der nicht stattfindet. Die Entscheidungen der nächsten Minuten liegen bei Ihnen.',
    'Egy korai előrejelző rendszer hibája olyan támadást jelez, amely nem történik meg. A következő percek döntései az Öné.',
  ),
  firstPrompt: (sideId) =>
    sideId === 'russia'
      ? L(
          'Five launches are reported from the United States. You cannot confirm them. How do you respond?',
          'Aus den Vereinigten Staaten werden fünf Starts gemeldet. Sie können sie nicht bestätigen. Wie reagieren Sie?',
          'Öt indítást jeleznek az Egyesült Államokból. Nem tudja megerősíteni őket. Hogyan válaszol?',
        )
      : L(
          'Five launches are reported from Russia. You cannot confirm them. How do you respond?',
          'Aus Russland werden fünf Starts gemeldet. Sie können sie nicht bestätigen. Wie reagieren Sie?',
          'Öt indítást jeleznek Oroszországból. Nem tudja megerősíteni őket. Hogyan válaszol?',
        ),
  opening: (sideId): ScenarioEvent[] => {
    const russian = sideId === 'russia';
    return [
      { kind: 'camera', t: 0, center: russian ? [60, 58] : [-98, 40], zoom: russian ? 2.6 : 3.2, durationSec: 0 },
      { kind: 'defcon', t: 10, level: 4 },
      {
        kind: 'caption', t: 20, durationSec: 180,
        text: russian
          ? L(
              'Night, Moscow time. A routine watch at the early-warning centre.',
              'Nacht, Moskauer Zeit. Eine Routineschicht im Frühwarnzentrum.',
              'Éjszaka, moszkvai idő szerint. Rutinügyelet a korai előrejelző központban.',
            )
          : L(
              'Early evening, Colorado. A routine watch at the early-warning centre.',
              'Früher Abend, Colorado. Eine Routineschicht im Frühwarnzentrum.',
              'Kora este, Colorado. Rutinügyelet a korai előrejelző központban.',
            ),
      },
      { kind: 'log', t: 120, severity: 'warn', text: ALARM },
      { kind: 'defcon', t: 200, level: 3 },
    ];
  },
  sides: [usa, russia],
};
