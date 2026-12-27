// Which country a point lies in, from the Natural Earth admin-0 polygons (the basemap's countries file). Pure: the
// caller loads the GeoJSON. Used to give each detonation the country of its ground zero.
import type { FeatureCollection, Position } from 'geojson';
import type { LngLat } from '../sim/geo';

const KM_PER_DEG = 111.195;

/** A point off every polygon (a coastal base on a simplified coastline) takes the nearest country within this. */
export const COAST_SNAP_KM = 30;

interface Poly {
  iso: string;
  /** [west, south, east, north] */
  box: [number, number, number, number];
  rings: Position[][]; // outer ring first, then holes
}

export interface CountryIndex {
  polys: Poly[];
}

function boxOf(ring: Position[]): [number, number, number, number] {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const [x, y] of ring) {
    w = Math.min(w, x!);
    e = Math.max(e, x!);
    s = Math.min(s, y!);
    n = Math.max(n, y!);
  }
  return [w, s, e, n];
}

export function buildCountryIndex(fc: FeatureCollection): CountryIndex {
  const polys: Poly[] = [];
  for (const f of fc.features) {
    const iso = (f.properties as { iso?: string } | null)?.iso;
    const g = f.geometry;
    if (!iso || !g) continue;
    const list = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    for (const rings of list) if (rings[0]?.length) polys.push({ iso, box: boxOf(rings[0]), rings });
  }
  return { polys };
}

function inRing(x: number, y: number, ring: Position[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi! > y !== yj! > y && x < ((xj! - xi!) * (y - yi!)) / (yj! - yi!) + xi!) inside = !inside;
  }
  return inside;
}

/** Distance (km) from a point to a short segment, on a local flat projection (good enough within the snap distance). */
function segmentKm(at: LngLat, a: Position, b: Position): number {
  const k = Math.cos((at[1] * Math.PI) / 180) * KM_PER_DEG;
  const ax = (a[0]! - at[0]) * k, ay = (a[1]! - at[1]) * KM_PER_DEG;
  const bx = (b[0]! - at[0]) * k, by = (b[1]! - at[1]) * KM_PER_DEG;
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const u = len2 > 0 ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / len2)) : 0;
  return Math.hypot(ax + u * dx, ay + u * dy);
}

const inPoly = (x: number, y: number, p: Poly): boolean => inRing(x, y, p.rings[0]!) && !p.rings.slice(1).some((h) => inRing(x, y, h));

/** ISO code of the country containing `at`, or of the nearest within COAST_SNAP_KM; null at sea. */
export function countryAt(index: CountryIndex, at: LngLat): string | null {
  const [x, y] = at;
  for (const p of index.polys) {
    const [w, s, e, n] = p.box;
    if (x >= w && x <= e && y >= s && y <= n && inPoly(x, y, p)) return p.iso;
  }
  const pad = COAST_SNAP_KM / KM_PER_DEG;
  let best: string | null = null;
  let bestKm = COAST_SNAP_KM;
  for (const p of index.polys) {
    const [w, s, e, n] = p.box;
    const padLng = pad / Math.max(0.05, Math.cos((y * Math.PI) / 180));
    if (x < w - padLng || x > e + padLng || y < s - pad || y > n + pad) continue;
    const ring = p.rings[0]!;
    for (let i = 1; i < ring.length; i++) {
      const d = segmentKm(at, ring[i - 1]!, ring[i]!);
      if (d < bestKm) {
        bestKm = d;
        best = p.iso;
      }
    }
  }
  return best;
}
