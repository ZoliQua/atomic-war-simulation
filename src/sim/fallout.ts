import { type LngLat, bearingDeg, destination, haversineKm } from './geo';
import {
  FALLOUT_LENGTH_1MT_KM,
  FALLOUT_LENGTH_EXPONENT,
  FALLOUT_POLYGON_VERTICES,
  FALLOUT_UPWIND_OFFSET,
  FALLOUT_WIDTH_RATIO,
  FALLOUT_WIND_KMH,
} from './params';

export type FalloutBand = 'lethal' | 'severe' | 'light';

/** Most severe first. */
const BANDS: readonly FalloutBand[] = ['lethal', 'severe', 'light'];

/** Direction the plume travels (degrees clockwise from north): easterly in the mid-latitudes, westerly elsewhere. */
export function windBearingDeg(latDeg: number, override?: number): number {
  if (override !== undefined) return override;
  const a = Math.abs(latDeg);
  return a >= 30 && a <= 60 ? 90 : 270;
}

export function plumeLengthKm(band: FalloutBand, yieldKt: number): number {
  return FALLOUT_LENGTH_1MT_KM[band] * (yieldKt / 1000) ** FALLOUT_LENGTH_EXPONENT;
}

/** Position of `point` in the plume frame: s downwind, c crosswind (km). */
function localFrame(point: LngLat, gz: LngLat, bearing: number): { s: number; c: number } {
  const d = haversineKm(gz, point);
  if (d === 0) return { s: 0, c: 0 };
  const rel = ((bearingDeg(gz, point) - bearing) * Math.PI) / 180;
  return { s: d * Math.cos(rel), c: d * Math.sin(rel) };
}

/** Ellipse geometry along the downwind axis: centre, semi-major, semi-minor (km). */
function ellipse(band: FalloutBand, yieldKt: number): { s0: number; a: number; b: number } {
  const L = plumeLengthKm(band, yieldKt);
  const a = L / 2;
  return { s0: a - FALLOUT_UPWIND_OFFSET * L, a, b: (FALLOUT_WIDTH_RATIO * L) / 2 };
}

/** Most severe band containing `point`, or null. */
export function bandAt(point: LngLat, gz: LngLat, yieldKt: number, bearing: number): FalloutBand | null {
  const { s, c } = localFrame(point, gz, bearing);
  for (const band of BANDS) {
    const e = ellipse(band, yieldKt);
    if (((s - e.s0) / e.a) ** 2 + (c / e.b) ** 2 <= 1) return band;
  }
  return null;
}

/** Hours until the plume front reaches `point` (downwind distance / wind speed), min 0. */
export function arrivalHours(point: LngLat, gz: LngLat, bearing: number): number {
  return Math.max(0, localFrame(point, gz, bearing).s / FALLOUT_WIND_KMH);
}

/**
 * Band ellipse truncated to the part within 24·h km downwind; closed implicitly (flat cut at the front).
 * Longitudes are unwrapped relative to gz (each within ±180° of gz longitude).
 */
export function plumePolygon(
  gz: LngLat,
  yieldKt: number,
  bearing: number,
  band: FalloutBand,
  hoursSinceDet: number,
): LngLat[] {
  const { s0, a, b } = ellipse(band, yieldKt);
  const front = FALLOUT_WIND_KMH * hoursSinceDet;
  const n = FALLOUT_POLYGON_VERTICES;
  if (!(hoursSinceDet > 0) || front <= s0 - a) return [];
  const cosCut = (front - s0) / a;
  const full = cosCut >= 1;
  const theta0 = full ? 0 : Math.acos(cosCut);
  const span = full ? 2 * Math.PI : 2 * Math.PI - 2 * theta0;
  const steps = full ? n : n - 1;
  const out: LngLat[] = [];
  for (let i = 0; i < n; i++) {
    const th = theta0 + (span * i) / steps;
    const s = s0 + a * Math.cos(th);
    const c = b * Math.sin(th);
    const p = destination(gz, bearing + (Math.atan2(c, s) * 180) / Math.PI, Math.hypot(s, c));
    out.push([gz[0] + ((((p[0] - gz[0] + 180) % 360) + 360) % 360) - 180, p[1]]);
  }
  return out;
}
