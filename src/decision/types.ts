import type { LocalizedText } from '../i18n';
import type { Burst } from '../sim/effects';
import type { LngLat } from '../sim/geo';
import type { Actor, Scenario, ScenarioEvent } from '../sim/types';
import type { Place } from '../scenarios/places';

/** Escalation level: 0 hold, 1 alert, 2 demo, 3 limited, 4 extended, 5 full. */
export type Level = 0 | 1 | 2 | 3 | 4 | 5;

export type LevelKey = 'hold' | 'alert' | 'demo' | 'limited' | 'extended' | 'full';

export interface Doctrine {
  nuclearThreshold: Level;
  proportionality: 0 | 1;
  launchOnWarning: number;
  deescalation: number;
  initiative: number;
  reactionSec: number;
}

export interface Weapon {
  id: string;
  kind: 'missile' | 'bomber' | 'slbm' | 'cruise';
  maxRangeKm: number;
  yields: number[];
  from: LngLat[];
}

export interface CrisisSite {
  id: string;
  place: Place;
  burst: Burst;
}

export interface CrisisSide {
  actor: Actor;
  targets: CrisisSite[];
  weapons: Weapon[];
  demoSite: LngLat;
  doctrine: Doctrine;
  fullStrike: ScenarioEvent[];
}

export interface Crisis {
  id: string;
  scenarioId: string;
  seed: number;
  startUtc: string;
  maxDurationSec: number;
  quietSec: number;
  firstDecisionT: number;
  title: LocalizedText;
  summary: LocalizedText;
  firstPrompt: (sideId: string) => LocalizedText;
  opening: (sideId: string) => ScenarioEvent[];
  sides: [CrisisSide, CrisisSide];
}

export interface StrikePick {
  siteId: string;
  weaponId: string;
  yieldKt: number;
  burst: Burst;
}

/** picks only for level 3, length 1-3. */
export interface Decision {
  level: Level;
  picks?: StrikePick[];
}

export interface DecisionPoint {
  index: number;
  t: number;
  timeSec: number;
  prompt: LocalizedText;
  levels: Level[];
  incoming: number;
}

export type EndReason = 'ceasefire' | 'exchange' | 'rounds' | 'time';

export interface GameRun {
  scenario: Scenario;
  points: DecisionPoint[];
  pending: DecisionPoint | null;
  ended: EndReason | null;
  adversaryLevels: Level[];
  arsenalLeft: Record<string, number>;
}
