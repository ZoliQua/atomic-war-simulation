// Health care and buildings after the detonations: people in the damage zones, hospital beds lost and left, injured
// per remaining bed and physicians among the casualties, per country of ground zero. An estimate with a range from
// national averages (World Bank rates in src/data/countryStats.ts, BEDS_LOST_SHARE in params.ts); never part of the
// counters. Pure.
import { COUNTRY_STATS, WORLD_BEDS_PER_1000, WORLD_DOCTORS_PER_1000 } from '../data/countryStats';
import type { Range } from './global';
import { BEDS_LOST_SHARE } from './params';
import { popScale } from './period';

/** Casualties and damage-zone population from the detonations in one country (iso null: at sea or unknown). */
export interface CountryTotals {
  iso: string | null;
  deaths: number;
  injured: number;
  severePop: number;
  moderatePop: number;
}

export interface CountryHealth extends CountryTotals {
  /** Hospital beds in the whole country before the war (its population in the scenario's year). */
  beds: number;
  bedsLost: Range;
  /** Injured per hospital bed still standing; Infinity when none is left. low/high follow bedsLost. */
  injuredPerBed: Range;
  /** Physicians among the dead and injured, at the national rate. */
  doctorsHit: number;
}

export interface HealthEffects {
  severePop: number;
  moderatePop: number;
  injured: number;
  bedsLost: Range;
  doctorsHit: number;
  /** Countries with detonations on land, most injured first. */
  countries: CountryHealth[];
}

const rate = (iso: string | null, col: 3 | 4, world: number): number => ((iso ? COUNTRY_STATS[iso]?.[col] : null) ?? world) / 1000;

export function healthEffects(totals: readonly CountryTotals[], populationYear?: number): HealthEffects {
  const countries: CountryHealth[] = [];
  const sum = { severePop: 0, moderatePop: 0, injured: 0, doctorsHit: 0, low: 0, central: 0, high: 0 };
  for (const c of totals) {
    const bedRate = rate(c.iso, 3, WORLD_BEDS_PER_1000);
    const doctorsHit = Math.max(0, c.deaths + c.injured) * rate(c.iso, 4, WORLD_DOCTORS_PER_1000);
    sum.severePop += c.severePop;
    sum.moderatePop += c.moderatePop;
    sum.injured += c.injured;
    sum.doctorsHit += doctorsHit;
    const people = c.iso ? (COUNTRY_STATS[c.iso]?.[0] ?? 0) * popScale(c.iso, populationYear) : 0;
    const beds = people * bedRate;
    const lost = (e: keyof typeof BEDS_LOST_SHARE): number => {
      const [s, m] = BEDS_LOST_SHARE[e];
      const v = bedRate * (s * c.severePop + m * c.moderatePop);
      return beds > 0 ? Math.min(beds, v) : v;
    };
    const bedsLost = { low: lost('low'), central: lost('central'), high: lost('high') };
    sum.low += bedsLost.low;
    sum.central += bedsLost.central;
    sum.high += bedsLost.high;
    if (!c.iso || beds <= 0) continue;
    const perBed = (l: number): number => (beds - l > 0 ? Math.max(0, c.injured) / (beds - l) : Infinity);
    countries.push({
      ...c,
      beds,
      bedsLost,
      injuredPerBed: { low: perBed(bedsLost.low), central: perBed(bedsLost.central), high: perBed(bedsLost.high) },
      doctorsHit,
    });
  }
  countries.sort((a, b) => b.injured - a.injured);
  return {
    severePop: sum.severePop,
    moderatePop: sum.moderatePop,
    injured: sum.injured,
    bedsLost: { low: sum.low, central: sum.central, high: sum.high },
    doctorsHit: sum.doctorsHit,
    countries,
  };
}
