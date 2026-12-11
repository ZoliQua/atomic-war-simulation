// A small two-side test crisis on India–Pakistan places. Every knob a game test needs is overridable.
import { fullStrikePlan } from '../../src/decision/strikes';
import type { Crisis, CrisisSide, Doctrine } from '../../src/decision/types';
import { L } from '../../src/scenarios/build';
import { indiaPakistan } from '../../src/scenarios/india-pakistan';
import { SITE } from '../../src/scenarios/places';
import type { ScenarioEvent } from '../../src/sim/types';

export const BASE_DOCTRINE: Doctrine = {
  nuclearThreshold: 2,
  proportionality: 1,
  launchOnWarning: 0.3,
  deescalation: 0.5,
  initiative: 0.2,
  reactionSec: 300,
};

export interface CrisisOptions {
  /** Doctrine of the adversary (Pakistan, when playing India). */
  adversary?: Partial<Doctrine>;
  /** Doctrine of the player side (India). */
  player?: Partial<Doctrine>;
  indiaWarheads?: number;
  pakistanWarheads?: number;
  /** Level of the defcon event in the opening; omitted = no defcon event. */
  defcon?: 1 | 2 | 3 | 4 | 5;
  maxDurationSec?: number;
  quietSec?: number;
}

export function makeCrisis(o: CrisisOptions = {}): Crisis {
  const india: CrisisSide = {
    actor: { id: 'india', name: L('India', 'Indien', 'India'), color: [255, 170, 80], countries: ['IND'], warheads: o.indiaWarheads ?? 180 },
    targets: [
      { id: 'sargodha', place: SITE.sargodhaAir, burst: 'surface' },
      { id: 'kamra', place: SITE.kamraAir, burst: 'surface' },
      { id: 'khushab', place: SITE.khushabNuclear, burst: 'surface' },
      { id: 'karachi-air', place: SITE.karachiAir, burst: 'surface' },
    ],
    weapons: [
      { id: 'prithvi', kind: 'missile', maxRangeKm: 350, yields: [12], from: [[75.6, 31.4]] },
      { id: 'agni', kind: 'missile', maxRangeKm: 2500, yields: [40, 200], from: [[77.2, 28.6], [73.0, 26.3]] },
    ],
    demoSite: [66.0, 22.0],
    doctrine: { ...BASE_DOCTRINE, ...o.player },
    fullStrike: fullStrikePlan(indiaPakistan, 'india', [66.0, 22.0]),
  };
  const pakistan: CrisisSide = {
    actor: { id: 'pakistan', name: L('Pakistan', 'Pakistan', 'Pakisztán'), color: [235, 84, 60], countries: ['PAK'], warheads: o.pakistanWarheads ?? 170 },
    targets: [
      { id: 'ambala', place: SITE.ambalaAir, burst: 'surface' },
      { id: 'adampur', place: SITE.adampurAir, burst: 'surface' },
      { id: 'pathankot', place: SITE.pathankotAir, burst: 'surface' },
      { id: 'jodhpur-air', place: SITE.jodhpurAir, burst: 'surface' },
    ],
    weapons: [
      { id: 'shaheen', kind: 'missile', maxRangeKm: 2000, yields: [40], from: [[72.6, 32.0], [67.0, 25.0]] },
    ],
    demoSite: [68.0, 21.5],
    doctrine: { ...BASE_DOCTRINE, ...o.adversary },
    fullStrike: fullStrikePlan(indiaPakistan, 'pakistan', [68.0, 21.5]),
  };
  return {
    id: 'test-crisis',
    scenarioId: 'india-pakistan',
    seed: 4242,
    startUtc: '2027-04-14T00:30:00Z',
    maxDurationSec: o.maxDurationSec ?? 48 * 3600,
    quietSec: o.quietSec ?? 1800,
    firstDecisionT: 600,
    title: L('Test crisis', 'Testkrise', 'Tesztválság'),
    summary: L('A test crisis.', 'Eine Testkrise.', 'Egy tesztválság.'),
    firstPrompt: () => L('First decision.', 'Erste Entscheidung.', 'Első döntés.'),
    opening: (): ScenarioEvent[] => [
      { kind: 'log', t: 0, severity: 'info', text: L('Opening.', 'Eröffnung.', 'Nyitás.') },
      ...(o.defcon ? [{ kind: 'defcon' as const, t: 10, level: o.defcon }] : []),
    ],
    sides: [india, pakistan],
  };
}
