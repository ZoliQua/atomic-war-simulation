import type { LocalizedText } from '../i18n';
import type { Burst } from './effects';
import type { LngLat } from './geo';

export type Carrier = 'icbm' | 'slbm' | 'mrbm' | 'bomber' | 'fighter' | 'cruise' | 'srbm' | 'tactical';

export interface Actor {
  id: string;
  name: LocalizedText;
  color: [number, number, number];
  countries: string[]; // ISO_A3
  warheads: number;
}

export interface Target {
  at: LngLat;
  name?: LocalizedText;
  weight?: number;
}

export type ScenarioEvent =
  | { kind: 'launch'; t: number; actor: string; carrier: Carrier; from: LngLat; to: Target; yieldKt: number; burst: Burst }
  | { kind: 'salvo'; t: number; actor: string; carrier: Carrier; from: LngLat[]; targets: Target[]; count: number; yieldKt: number | number[]; burst: Burst; spreadSec: number }
  | { kind: 'defcon'; t: number; level: 1 | 2 | 3 | 4 | 5 }
  | { kind: 'caption'; t: number; durationSec: number; text: LocalizedText }
  | { kind: 'log'; t: number; text: LocalizedText; severity: 'info' | 'warn' | 'critical' }
  | { kind: 'camera'; t: number; center: LngLat; zoom: number; durationSec: number };

export interface Scenario {
  id: string;
  type: 'real' | 'fictional';
  /** A historical what-if: real states, forces and events of the year, with one decision taken differently. */
  historical?: boolean;
  /** Citations the scenario rests on (shown in the printed report); language-neutral. */
  sources?: string[];
  year: number;
  title: LocalizedText;
  summary: LocalizedText;
  startUtc: string;
  durationSec: number;
  seed: number;
  windOverrideDeg?: number;
  /**
   * The population is that of this year (a historical scenario): each detonation's people are scaled by its
   * country's population then, as a share of the grid's 2025 (src/sim/period.ts). Only years in PERIOD_YEARS.
   */
  populationYear?: number;
  /** Most people shelter from fallout (the editor's civil-defence option; see FALLOUT_SHELTERED_BAND). */
  shelter?: boolean;
  actors: Actor[];
  events: ScenarioEvent[];
}

export interface Warhead {
  id: string;
  actor: string;
  carrier: Carrier;
  from: LngLat;
  to: LngLat;
  targetName?: LocalizedText;
  launchT: number;
  detT: number;
  yieldKt: number;
  burst: Burst;
  path: LngLat[]; // unwrapped great circle, 64 segments
}

export interface ExpandedScenario {
  scenario: Scenario;
  warheads: Warhead[]; // sorted by detT, then id
  meta: ScenarioEvent[]; // non-launch events sorted by t
}

export interface DetonationImpact {
  warheadId: string;
  deaths: number;
  injured: number;
  affected: number;
  /** People in the area assumed to burn (each cell counted once over all detonations): the soot estimate's input. */
  firePop: number;
  /** People in cells where most buildings collapse (≥ DAMAGE_SEVERE_PSI), each cell counted once in its worst class. */
  severePop: number;
  /** People in cells with heavy but mostly repairable damage (DAMAGE_MODERATE_PSI to DAMAGE_SEVERE_PSI). */
  moderatePop: number;
  /** Country (ISO alpha-3) of the ground zero; null at sea or when unknown. */
  iso: string | null;
  /** Further fallout deaths on days 3–14 (an estimate outside the counters; see FALLOUT_LATER_DEATH). */
  falloutLaterDeaths: number;
  falloutDeathsByHour: Float32Array; // cumulative, length 49
  falloutInjuredByHour: Float32Array; // cumulative, length 49
}

export interface CasualtyResult {
  impacts: DetonationImpact[]; // same order as warheads
}

export interface Stats {
  detonations: number;
  megatons: number;
  deaths: number;
  injured: number;
  affected: number;
}

export interface LogEntry {
  t: number;
  text: LocalizedText;
  severity: 'info' | 'warn' | 'critical';
  /** Set on detonation entries, so the UI can name an unnamed target (e.g. nearest city) instead of `text`'s coordinates. */
  warhead?: Warhead;
}

export interface SimState {
  t: number;
  defcon: 1 | 2 | 3 | 4 | 5;
  inFlight: { w: Warhead; pos: LngLat; progress: number }[];
  detonated: Warhead[];
  recent: { w: Warhead; age: number }[]; // age < 60 s
  captions: LocalizedText[];
  log: LogEntry[];
  stats: Stats;
  arsenalLeft: Record<string, number>;
}
