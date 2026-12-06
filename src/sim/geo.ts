export type LngLat = [number, number];

export const EARTH_RADIUS_KM = 6371.0088;

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

export function haversineKm(a: LngLat, b: LngLat): number {
  const dLat = (b[1] - a[1]) * RAD;
  const dLng = (b[0] - a[0]) * RAD;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial bearing from a to b, degrees clockwise from north in [0, 360). */
export function bearingDeg(a: LngLat, b: LngLat): number {
  const φ1 = a[1] * RAD;
  const φ2 = b[1] * RAD;
  const dλ = (b[0] - a[0]) * RAD;
  const y = Math.sin(dλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(dλ);
  return (Math.atan2(y, x) * DEG + 360) % 360;
}

export function destination(from: LngLat, bearing: number, distKm: number): LngLat {
  const δ = distKm / EARTH_RADIUS_KM;
  const θ = bearing * RAD;
  const φ1 = from[1] * RAD;
  const λ1 = from[0] * RAD;
  const sinφ2 = Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ);
  const φ2 = Math.asin(Math.max(-1, Math.min(1, sinφ2)));
  const λ2 =
    λ1 +
    Math.atan2(Math.sin(θ) * Math.sin(δ) * Math.cos(φ1), Math.cos(δ) - Math.sin(φ1) * sinφ2);
  return [((((λ2 * DEG + 180) % 360) + 360) % 360) - 180, φ2 * DEG];
}

/** `segments + 1` points along the great circle a to b (slerp); endpoints are exact copies. */
export function greatCircle(a: LngLat, b: LngLat, segments: number): LngLat[] {
  const toVec = (p: LngLat): [number, number, number] => {
    const φ = p[1] * RAD;
    const λ = p[0] * RAD;
    return [Math.cos(φ) * Math.cos(λ), Math.cos(φ) * Math.sin(λ), Math.sin(φ)];
  };
  const va = toVec(a);
  const vb = toVec(b);
  const dot = Math.max(-1, Math.min(1, va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2]));
  const omega = Math.acos(dot);
  const sinO = Math.sin(omega);
  const out: LngLat[] = [[a[0], a[1]]];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const ka = sinO < 1e-12 ? 1 - t : Math.sin((1 - t) * omega) / sinO;
    const kb = sinO < 1e-12 ? t : Math.sin(t * omega) / sinO;
    const x = ka * va[0] + kb * vb[0];
    const y = ka * va[1] + kb * vb[1];
    const z = ka * va[2] + kb * vb[2];
    out.push([Math.atan2(y, x) * DEG, Math.atan2(z, Math.hypot(x, y)) * DEG]);
  }
  out.push([b[0], b[1]]);
  return out;
}

/** Shift longitudes by multiples of 360 so consecutive points differ by less than 180 degrees. */
export function unwrapPath(path: LngLat[]): LngLat[] {
  const out: LngLat[] = [];
  let offset = 0;
  for (let i = 0; i < path.length; i++) {
    const p = path[i]!;
    if (i > 0) {
      const d = p[0] - path[i - 1]![0];
      if (d > 180) offset -= 360;
      else if (d < -180) offset += 360;
    }
    out.push([p[0] + offset, p[1]]);
  }
  return out;
}

/** Area in km² of a lat/lng cell of `cellDeg` size centred on `latDeg` (spherical band formula). */
export function cellAreaKm2(latDeg: number, cellDeg: number): number {
  const half = (cellDeg / 2) * RAD;
  const φ = latDeg * RAD;
  return EARTH_RADIUS_KM ** 2 * (cellDeg * RAD) * (Math.sin(φ + half) - Math.sin(φ - half));
}
