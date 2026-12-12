import { LayerExtension, type Layer } from '@deck.gl/core';
import { haversineKm } from '../sim/geo';
import type { Carrier, Warhead } from '../sim/types';

export type Projection = 'map' | 'globe';

// ---------------------------------------------------------------- far-side culling

/**
 * Shader hooks that hide whatever lies behind the globe's horizon. Many sim layers draw with
 * `depthCompare: 'always'` (additive glows over a flat map), which on a globe would show the far hemisphere
 * through the near one; this discards those fragments instead. A no-op outside globe projection
 * (`project_globe_is_occluded` returns false there).
 */
export const GLOBE_HORIZON_INJECT = {
  'vs:#decl': `\
out float vGlobeHidden;
`,
  'vs:#main-end': `\
vGlobeHidden = project_globe_is_occluded(geometry.position.xyz) ? 1.0 : 0.0;
`,
  'fs:#decl': `\
in float vGlobeHidden;
`,
  'fs:#main-start': `\
if (vGlobeHidden > 0.5) discard;
`,
} as const;

type Inject = Record<string, string>;

/** Merges shader injections hook by hook (code for the same hook is concatenated, `a` first). */
export function mergeInject(a: Inject | undefined, b: Inject | undefined): Inject {
  const out: Inject = { ...(a ?? {}) };
  for (const [k, v] of Object.entries(b ?? {})) out[k] = out[k] ? `${out[k]}\n${v}` : v;
  return out;
}

class GlobeHorizonExtension extends LayerExtension {
  static extensionName = 'GlobeHorizonExtension';
  getShaders(this: Layer): { inject: Inject } {
    return { inject: { ...GLOBE_HORIZON_INJECT } };
  }
}

/** Stable extensions array (a new array would re-initialize the layer): add it to every top-level layer. */
export const GLOBE_EXTENSIONS = [new GlobeHorizonExtension()];

/** Attaches the far-side culling to a layer (composite layers pass it on to their sublayers). */
export function withHorizon(layer: Layer): Layer {
  return layer.props.extensions === GLOBE_EXTENSIONS ? layer : layer.clone({ extensions: GLOBE_EXTENSIONS });
}

// ---------------------------------------------------------------- lofted trajectories (globe only)

const BALLISTIC: ReadonlySet<Carrier> = new Set<Carrier>(['icbm', 'slbm', 'mrbm', 'srbm', 'tactical']);
/** Apogee of a minimum-energy ballistic trajectory, roughly a quarter of the ground range (Wright, Physics & Society 1992). */
const APOGEE_PER_RANGE = 0.25;
const APOGEE_MIN_KM = 30;
/** Long-range ICBM apogees stay near 1,200–1,300 km. */
const APOGEE_MAX_KM = 1300;
/** Aircraft and cruise missiles: drawn just above the surface so they are not hidden by it. */
const AIR_ALT_KM = 10;

const apogeeCache = new WeakMap<Warhead, number>();
/** Peak drawing altitude of a warhead's path in metres. */
export function apogeeM(w: Warhead): number {
  let a = apogeeCache.get(w);
  if (a === undefined) {
    if (!BALLISTIC.has(w.carrier)) a = AIR_ALT_KM * 1000;
    else a = Math.min(APOGEE_MAX_KM, Math.max(APOGEE_MIN_KM, APOGEE_PER_RANGE * haversineKm(w.from, w.to))) * 1000;
    apogeeCache.set(w, a);
  }
  return a;
}

/** Drawing altitude (m) at flight fraction `f` ∈ [0, 1]: a parabola for ballistic carriers, flat for aircraft. */
export function altitudeAt(w: Warhead, f: number): number {
  const peak = apogeeM(w);
  if (!BALLISTIC.has(w.carrier)) return peak;
  const k = Math.min(1, Math.max(0, f));
  return peak * 4 * k * (1 - k);
}

const loftCache = new WeakMap<Warhead, [number, number, number][]>();
/** The warhead's ground path with altitudes (metres), for the globe view. */
export function loftedPath(w: Warhead): [number, number, number][] {
  let p = loftCache.get(w);
  if (!p) {
    const n = w.path.length;
    p = w.path.map((q, i) => [q[0], q[1], altitudeAt(w, n > 1 ? i / (n - 1) : 1)]);
    loftCache.set(w, p);
  }
  return p;
}

// ---------------------------------------------------------------- near side of the globe (screen-space UI)

/**
 * Largest angle (degrees) between the view centre and a point still treated as visible. The camera sits a finite
 * distance above the globe, so slightly less than a hemisphere is visible; points near the limb are dropped.
 */
const NEAR_SIDE_MAX_DEG = 80;
const EARTH_KM = 6371.0088;

/** Whether `at` faces the camera of a globe view centred on (`longitude`, `latitude`). */
export function onNearSide(at: readonly [number, number], center: { longitude: number; latitude: number }): boolean {
  const deg = (haversineKm([at[0], at[1]], [center.longitude, center.latitude]) / EARTH_KM) * (180 / Math.PI);
  return deg <= NEAR_SIDE_MAX_DEG;
}
