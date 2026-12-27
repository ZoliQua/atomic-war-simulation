import {
  DOSE_RELAX_KM,
  FIREBALL_COEFF,
  FIREBALL_EXPONENT,
  MIN_DIST_KM,
  PSI_TABLE,
  R500_TABLE,
  RAD_REFERENCE_REM,
  SEARCH_MAX_KM,
  SEARCH_MIN_KM,
  SEARCH_TOL_KM,
  THERMAL_CAL_PER_KT_KM2,
  THERMAL_FRACTION,
  THIRD_DEGREE_CAL_CM2,
  VISIBILITY_KM,
  BURNED_AREA_KM2_AT_15KT,
} from './params';

export type Burst = 'air' | 'surface';

export interface EffectRadii {
  fireball: number;
  psi20: number;
  psi5: number;
  psi1: number;
  thermal3rd: number;
  rad500: number;
}

/** Table of [ln d1, ln psi], ascending d1. */
function psiPoints(burst: Burst): Array<[number, number]> {
  const col = burst === 'air' ? 1 : 2;
  return PSI_TABLE.map((row) => [Math.log(row[col]!), Math.log(row[0])]);
}
const PSI_POINTS = { air: psiPoints('air'), surface: psiPoints('surface') };

export function overpressurePsi(distKm: number, yieldKt: number, burst: Burst): number {
  if (!(yieldKt > 0)) return 0;
  const pts = PSI_POINTS[burst];
  const d1 = distKm / Math.cbrt(yieldKt);
  const first = pts[0]!;
  if (!(d1 > 0) || Math.log(d1) <= first[0]) return Math.exp(first[1]); // clamp to table max
  const x = Math.log(d1);
  let i = 0;
  while (i < pts.length - 2 && x > pts[i + 1]![0]) i++;
  const [x0, y0] = pts[i]!;
  const [x1, y1] = pts[i + 1]!;
  return Math.exp(y0 + ((y1 - y0) * (x - x0)) / (x1 - x0)); // end segment extrapolates
}

export function thermalFluence(distKm: number, yieldKt: number, burst: Burst): number {
  if (!(yieldKt > 0)) return 0;
  const d = Math.max(distKm, MIN_DIST_KM);
  return (
    (THERMAL_FRACTION[burst] * yieldKt * THERMAL_CAL_PER_KT_KM2 * Math.exp(-d / VISIBILITY_KM)) /
    (d * d)
  );
}

function r500(yieldKt: number): number {
  const t = R500_TABLE;
  const x = Math.log(yieldKt);
  let i = 0;
  while (i < t.length - 2 && x > Math.log(t[i + 1]![0])) i++;
  const [k0, r0] = t[i]!;
  const [k1, r1] = t[i + 1]!;
  const x0 = Math.log(k0);
  const x1 = Math.log(k1);
  return Math.exp(Math.log(r0) + ((Math.log(r1) - Math.log(r0)) * (x - x0)) / (x1 - x0));
}

export function initialDoseRem(distKm: number, yieldKt: number): number {
  if (!(yieldKt > 0)) return 0;
  const r = Math.max(distKm, MIN_DIST_KM);
  const r5 = r500(yieldKt);
  return RAD_REFERENCE_REM * (r5 / r) ** 2 * Math.exp(-(r - r5) / DOSE_RELAX_KM);
}

export function fireballRadiusKm(yieldKt: number, burst: Burst): number {
  if (!(yieldKt > 0)) return 0;
  return FIREBALL_COEFF[burst] * yieldKt ** FIREBALL_EXPONENT;
}

/** Radius where the strictly decreasing `f` falls to `target`. */
function bisectDecreasing(f: (km: number) => number, target: number): number {
  if (f(SEARCH_MIN_KM) <= 0) return 0; // zero effect everywhere (e.g. non-positive yield)
  let lo = SEARCH_MIN_KM;
  let hi = SEARCH_MAX_KM;
  if (f(lo) <= target) return lo;
  if (f(hi) >= target) return hi;
  while (hi - lo > SEARCH_TOL_KM) {
    const mid = (lo + hi) / 2;
    if (f(mid) > target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function radiusForPsi(psi: number, yieldKt: number, burst: Burst): number {
  return bisectDecreasing((d) => overpressurePsi(d, yieldKt, burst), psi);
}

export function radiusForFluence(q: number, yieldKt: number, burst: Burst): number {
  return bisectDecreasing((d) => thermalFluence(d, yieldKt, burst), q);
}

export function radiusForDose(rem: number, yieldKt: number): number {
  return bisectDecreasing((d) => initialDoseRem(d, yieldKt), rem);
}

export function effectRadii(yieldKt: number, burst: Burst): EffectRadii {
  return {
    fireball: fireballRadiusKm(yieldKt, burst),
    psi20: radiusForPsi(20, yieldKt, burst),
    psi5: radiusForPsi(5, yieldKt, burst),
    psi1: radiusForPsi(1, yieldKt, burst),
    thermal3rd: radiusForFluence(THIRD_DEGREE_CAL_CM2, yieldKt, burst),
    rad500: radiusForDose(RAD_REFERENCE_REM, yieldKt),
  };
}

/** Radius (km) of the area assumed to burn: BURNED_AREA_KM2_AT_15KT scaled linearly with yield (Toon et al. 2007). */
export function fireRadiusKm(yieldKt: number): number {
  return Math.sqrt((BURNED_AREA_KM2_AT_15KT * Math.max(0, yieldKt)) / 15 / Math.PI);
}
