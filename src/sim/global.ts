// Global effects of the smoke from burning cities: stratospheric soot → global-mean cooling over years → people at
// risk of famine. Fits to published model studies (constants and sources in params.ts), each with a low–high range.
// Pure: no DOM, no randomness.
import {
  COOLING_A_C,
  COOLING_B_TG,
  COOLING_DECAY_YEARS,
  COOLING_FACTOR_HIGH,
  COOLING_FACTOR_LOW,
  COOLING_PEAK_UNTIL_YEARS,
  COOLING_RISE_YEARS,
  CALORIES_YEAR2,
  FAMINE_AT_RISK,
  FAMINE_STUDY_POP,
  PATTERN_LAND_BASE,
  PATTERN_LAND_NORTH,
  PATTERN_LAND_SOUTH,
  PATTERN_LAT_FROM,
  PATTERN_LAT_TO,
  PATTERN_OCEAN_BASE,
  PATTERN_OCEAN_EXTRA,
  SOOT_FACTOR_HIGH,
  SOOT_FACTOR_LOW,
  SOOT_KG_PER_BURNED_PERSON,
  SOOT_MEASURABLE_TG,
} from './params';
import { worldPop } from './period';

export interface Range {
  low: number;
  central: number;
  high: number;
}

export type Estimate = keyof Range;

/** Central stratospheric soot (Tg) from the people living in burned areas. */
export function sootTg(burnedPop: number): number {
  return (Math.max(0, burnedPop) * SOOT_KG_PER_BURNED_PERSON) / 1e9;
}

/** Peak global-mean cooling, °C (a positive number), for S Tg of soot, central climate response. */
export function peakCooling(soot: number): number {
  return COOLING_A_C * Math.log(1 + Math.max(0, soot) / COOLING_B_TG);
}

/** Share of the peak reached `years` after the war: builds over weeks, holds to year 2, then decays. */
export function coolingShape(years: number): number {
  if (years <= 0) return 0;
  const rise = 1 - Math.exp(-years / COOLING_RISE_YEARS);
  return years <= COOLING_PEAK_UNTIL_YEARS ? rise : rise * Math.exp(-(years - COOLING_PEAK_UNTIL_YEARS) / COOLING_DECAY_YEARS);
}

/** Global-mean cooling (°C, positive) `years` after the war, central climate response. */
export function coolingAt(soot: number, years: number): number {
  return peakCooling(soot) * coolingShape(years);
}

/** Linear interpolation in a [soot, value] table, held above its last point. */
function interp(pts: readonly (readonly [number, number])[], soot: number): number {
  const s = Math.max(0, soot);
  for (let i = 1; i < pts.length; i++) {
    const [s1, p1] = pts[i]!;
    if (s <= s1) {
      const [s0, p0] = pts[i - 1]!;
      return p0 + ((s - s0) / (s1 - s0)) * (p1 - p0);
    }
  }
  return pts[pts.length - 1]![1];
}

/**
 * People at risk of starvation in year 2 for S Tg of soot, scaled from the study's population (2010) to the world
 * of `populationYear` (the grid's year when undefined).
 */
export function famineAtRisk(soot: number, populationYear?: number): number {
  return (interp(FAMINE_AT_RISK, soot) * worldPop(populationYear)) / FAMINE_STUDY_POP;
}

/** Change in the world's food calories in year 2, % (negative), for S Tg of soot. */
export const caloriesYear2 = (soot: number): number => interp(CALORIES_YEAR2, soot);

export interface GlobalEffects {
  /** Stratospheric soot, Tg. */
  soot: Range;
  /** Peak global-mean cooling, °C (positive). The range combines soot and climate-model spread. */
  cooling: Range;
  /** People at risk of starvation in year 2. */
  famine: Range;
  /** Change in the world's food calories in year 2, % (negative; low is the smaller loss). */
  calories: Range;
  /** False when the central soot is too small for a marked global effect in the studies. */
  measurable: boolean;
}

export function globalEffects(burnedPop: number, populationYear?: number): GlobalEffects {
  const c = sootTg(burnedPop);
  const soot = { low: c * SOOT_FACTOR_LOW, central: c, high: c * SOOT_FACTOR_HIGH };
  return {
    soot,
    cooling: {
      low: peakCooling(soot.low) * COOLING_FACTOR_LOW,
      central: peakCooling(soot.central),
      high: peakCooling(soot.high) * COOLING_FACTOR_HIGH,
    },
    famine: { low: famineAtRisk(soot.low, populationYear), central: famineAtRisk(soot.central, populationYear), high: famineAtRisk(soot.high, populationYear) },
    calories: { low: caloriesYear2(soot.low), central: caloriesYear2(soot.central), high: caloriesYear2(soot.high) },
    measurable: c >= SOOT_MEASURABLE_TG,
  };
}

/** Cooling (°C, positive) for one end of the range, `years` after the war; the factor matches `globalEffects`. */
export function coolingFor(burnedPop: number, estimate: Estimate, years: number): number {
  const c = sootTg(burnedPop);
  const f = estimate === 'low' ? [SOOT_FACTOR_LOW, COOLING_FACTOR_LOW] : estimate === 'high' ? [SOOT_FACTOR_HIGH, COOLING_FACTOR_HIGH] : [1, 1];
  return coolingAt(c * f[0]!, years) * f[1]!;
}

const smooth = (a: number, b: number, x: number): number => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/** Schematic regional cooling factor at a latitude, over land or sea (before normalising to a global mean of 1). */
export function regionalFactor(latDeg: number, land: boolean): number {
  const band = smooth(PATTERN_LAT_FROM, PATTERN_LAT_TO, Math.abs(latDeg));
  if (!land) return PATTERN_OCEAN_BASE + PATTERN_OCEAN_EXTRA * band;
  return PATTERN_LAND_BASE + (latDeg >= 0 ? PATTERN_LAND_NORTH : PATTERN_LAND_SOUTH) * band;
}

/**
 * Per-cell factors on an equirectangular grid (row 0 at 90° N), scaled so their area-weighted mean is 1: the global
 * mean cooling times a cell's factor is its schematic local cooling. `land` holds 1 for land cells.
 */
export function regionalGrid(land: Uint8Array, w: number, h: number): Float32Array {
  const out = new Float32Array(w * h);
  let sum = 0;
  let weight = 0;
  for (let r = 0; r < h; r++) {
    const lat = 90 - ((r + 0.5) * 180) / h;
    const cw = Math.cos((lat * Math.PI) / 180);
    for (let c = 0; c < w; c++) {
      const f = regionalFactor(lat, land[r * w + c] === 1);
      out[r * w + c] = f;
      sum += f * cw;
      weight += cw;
    }
  }
  const norm = weight > 0 ? weight / sum : 1;
  for (let i = 0; i < out.length; i++) out[i]! *= norm;
  return out;
}
