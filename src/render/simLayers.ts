import { CompositeLayer, type DefaultProps, type Layer, type LayerProps, type UpdateParameters } from '@deck.gl/core';
import { TripsLayer } from '@deck.gl/geo-layers';
import { PathLayer, ScatterplotLayer, SolidPolygonLayer } from '@deck.gl/layers';
import { effectRadii, fireRadiusKm, type EffectRadii } from '../sim/effects';
import { plumeLengthKm, plumePolygon, windBearingDeg, type FalloutBand } from '../sim/fallout';
import { destination, unwrapPath, type LngLat } from '../sim/geo';
import { FALLOUT_WIDTH_RATIO, FALLOUT_WIND_KMH } from '../sim/params';
import type { SimState, Warhead } from '../sim/types';
import { altitudeAt, GLOBE_EXTENSIONS, GLOBE_HORIZON_INJECT, loftedPath, mergeInject } from './globe';

type RGB = [number, number, number];
type RGBA = [number, number, number, number];

export interface SimLayerOptions {
  quality: 'high' | 'normal';
  /** `fires`: the areas assumed to burn (absent: shown). */
  show: { trajectories: boolean; rings: boolean; fallout: boolean; fires?: boolean };
  actorColors: Record<string, RGB>;
  windOverrideDeg?: number;
  /** Globe projection: trajectories are lofted (apogee) and far-side fragments are culled. */
  globe?: boolean;
}

/** Trail length as a fraction of the flight time. */
const TRAIL_FRACTION = 0.25;
/** After detonation the remaining trail fades out over this many sim seconds (must be < 60 s, the `recent` window). */
const TRAIL_DRAIN_SEC = 40;
/** Flash grows fireball → 1 psi radius and fades over this many sim seconds. */
const FLASH_SEC = 20;
const FALLOUT_BANDS: readonly FalloutBand[] = ['light', 'severe', 'lethal']; // draw order: widest first

/** Additive blending (`blendFunc: [SRC_ALPHA, ONE]`); destination alpha untouched so it also adds over the transparent ocean. */
const ADDITIVE = {
  blend: true,
  blendColorOperation: 'add',
  blendColorSrcFactor: 'src-alpha',
  blendColorDstFactor: 'one',
  blendAlphaOperation: 'add',
  blendAlphaSrcFactor: 'zero',
  blendAlphaDstFactor: 'one',
  depthCompare: 'always',
} as const;
const NO_DEPTH = { depthCompare: 'always' } as const;

/** Sim palette (spec §8.6: white flash → orange fireball → fading red rings; sickly yellow-green fallout). */
export const SIM_COLORS = {
  flashHot: [255, 250, 238] as RGB,
  flashAmber: [255, 186, 96] as RGB,
  flashOrange: [255, 98, 34] as RGB,
  flashRed: [170, 28, 14] as RGB,
  ember: [255, 116, 52] as RGB,
  psi20: [255, 220, 178] as RGB, // white-orange
  psi5: [255, 140, 44] as RGB, // orange
  thermal: [232, 58, 30] as RGB, // red
  psi1: [150, 32, 24] as RGB, // dim red
  scorch: [110, 18, 8, 16] as RGBA,
  fallout: {
    lethal: [206, 214, 92, 56] as RGBA,
    severe: [178, 196, 84, 36] as RGBA,
    light: [150, 176, 80, 22] as RGBA,
  },
  /** Plume outlines (min 1 px), so narrow plumes still read at regional zoom; the light band stays faint. */
  falloutOutline: {
    lethal: [214, 222, 112, 170] as RGBA,
    severe: [190, 206, 98, 110] as RGBA,
    light: [160, 184, 88, 44] as RGBA,
  },
  /** Plume core along the wind axis (min px width), lethal and severe bands only: keeps plumes readable at regional zoom. */
  falloutCore: {
    lethal: [214, 222, 112, 130] as RGBA,
    severe: [190, 206, 98, 70] as RGBA,
    light: [0, 0, 0, 0] as RGBA,
  },
};

// ---------------------------------------------------------------- per-warhead caches

const radiiCache = new Map<string, EffectRadii>();
/** Effect radii in km, cached per (yield, burst): the bisection is too slow to run per frame. */
export function radiiFor(w: Warhead): EffectRadii {
  const key = `${w.yieldKt}|${w.burst}`;
  let r = radiiCache.get(key);
  if (!r) radiiCache.set(key, (r = effectRadii(w.yieldKt, w.burst)));
  return r;
}

const timestampCache = new WeakMap<Warhead, Float32Array>();
/** TripsLayer timestamps (sim seconds), linear launch → detonation along `w.path`; computed once per warhead. */
export function trailTimestamps(w: Warhead): Float32Array {
  let ts = timestampCache.get(w);
  if (!ts) {
    const n = w.path.length;
    ts = new Float32Array(n);
    const span = w.detT - w.launchT;
    for (let i = 0; i < n; i++) ts[i] = w.launchT + (n > 1 ? (span * i) / (n - 1) : span);
    timestampCache.set(w, ts);
  }
  return ts;
}

const trailLength = (w: Warhead): number => Math.max(1, TRAIL_FRACTION * (w.detT - w.launchT));

// ---------------------------------------------------------------- shader-extended primitives

/**
 * TripsLayer with a per-warhead trail length (25 % of its own flight) and a fade-out after detonation.
 * Segments outside the visible time window are culled in the vertex shader, so idle rows cost no fragments.
 */
class WarheadTrailsLayer<D = Warhead> extends TripsLayer<D, { getTrail: (d: D) => [number, number] }> {
  static layerName = 'WarheadTrailsLayer';
  static defaultProps = {
    getTrail: { type: 'accessor', value: [1, 0] },
  } as DefaultProps;

  getShaders() {
    const shaders = super.getShaders();
    if (this.context.device.type === 'webgpu') return shaders; // stock trips behaviour
    // Replaces the stock trips injection; the globe far-side culling (an extension) is kept.
    const horizon = this.props.extensions.includes(GLOBE_EXTENSIONS[0]!) ? GLOBE_HORIZON_INJECT : undefined;
    shaders.inject = mergeInject(horizon, {
      'vs:#decl': `\
in float instanceTimestamps;
in float instanceNextTimestamps;
in vec2 instanceTrail;
out float vTime;
out vec2 vTrail;
`,
      // Early out before PathLayer's join/miter maths: idle segments (not launched, outside the trail window,
      // or drained after detonation) cost almost nothing. Most pooled segments are idle on any given frame.
      'vs:#main-start': `\
if (min(instanceTimestamps, instanceNextTimestamps) > trips.currentTime ||
    max(instanceTimestamps, instanceNextTimestamps) < trips.currentTime - instanceTrail.x ||
    trips.currentTime > instanceTrail.y + ${TRAIL_DRAIN_SEC.toFixed(1)}) {
  gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
  vTime = 0.0;
  vTrail = vec2(1.0, 0.0);
  return;
}
`,
      'vs:#main-end': `\
vTime = instanceTimestamps + (instanceNextTimestamps - instanceTimestamps) * vPathPosition.y / vPathLength;
vTrail = instanceTrail;
`,
      'fs:#decl': `\
in float vTime;
in vec2 vTrail;
`,
      'fs:DECKGL_FILTER_COLOR': `\
float age = (trips.currentTime - vTime) / vTrail.x;
if (vTime > trips.currentTime || age > 1.0) {
  discard;
}
float k = 1.0 - age;
float drain = clamp(1.0 - (trips.currentTime - vTrail.y) / ${TRAIL_DRAIN_SEC.toFixed(1)}, 0.0, 1.0);
color.rgb = mix(color.rgb, vec3(1.0), pow(k, 24.0) * 0.4);
color.a *= k * k * drain;
`,
    });
    return shaders;
  }

  initializeState() {
    super.initializeState();
    this.getAttributeManager()!.addInstanced({
      instanceTrail: { size: 2, accessor: 'getTrail', defaultValue: [1, 0] },
    });
  }
}

/** Glow sprite shader: soft radial halo; `core` sets how much the centre is pushed toward white. */
const glowShader = (core: number): string => `\
float d = clamp(length(geometry.uv), 0.0, 1.0);
float halo = (1.0 - d) * (1.0 - d);
float hot = 1.0 - smoothstep(0.0, 0.3, d);
color.rgb = mix(color.rgb, vec3(1.0), hot * ${core.toFixed(2)});
color.a *= clamp(halo * 0.8 + hot * 0.5, 0.0, 1.0);
`;

/** Scatterplot drawn as a soft radial glow with a hot white core (sprite-style, no post-processing). */
class GlowScatterLayer<D = unknown> extends ScatterplotLayer<D> {
  static layerName = 'GlowScatterLayer';
  getShaders() {
    const shaders = super.getShaders();
    shaders.inject = { ...shaders.inject, 'fs:DECKGL_FILTER_COLOR': glowShader(0.7) };
    return shaders;
  }
}

/** Glow without the white core: ground-zero embers stay red-orange, distinct from white city dots. */
class EmberScatterLayer<D = unknown> extends ScatterplotLayer<D> {
  static layerName = 'EmberScatterLayer';
  getShaders() {
    const shaders = super.getShaders();
    shaders.inject = { ...shaders.inject, 'fs:DECKGL_FILTER_COLOR': glowShader(0.12) };
    return shaders;
  }
}

// ---------------------------------------------------------------- data diffs (append-only containers)

/** deck.gl `_dataDiff`. At runtime a falsy result means "everything changed" (lifecycle/props.ts); the typing omits that. */
type DataDiff = NonNullable<LayerProps['_dataDiff']>;
type RowRange = { startRow: number; endRow: number }[] | undefined;
const asDataDiff = (f: (next: unknown, prev: unknown) => RowRange): DataDiff => f as unknown as DataDiff;

const appended = new WeakMap<object, { prev: object; start: number }>();
/** `_dataDiff` for containers produced by `appendRows`: only the new rows are tessellated. */
const appendDiff = asDataDiff((next, prev) => {
  const info = appended.get(next as object);
  if (info && info.prev === prev) return [{ startRow: info.start, endRow: (next as unknown[]).length }];
  return undefined;
});
function appendRows<T>(prev: T[], rows: T[]): T[] {
  const next = prev.concat(rows);
  appended.set(next, { prev, start: prev.length });
  return next;
}

// ---------------------------------------------------------------- trajectories: append-only trail pool

/**
 * Rows of the trails layer: every in-flight warhead plus recently detonated ones still draining.
 * The pool is append-only between frames (idle rows are hidden by the shader); new launches first go to a
 * small `fresh` list that is re-tessellated each frame and merged into the pool in batches, because every
 * pool change re-uploads the pool's whole (fp64) position buffer. Compacted when over half the rows are idle.
 */
const pool = { rows: [] as Warhead[], member: new WeakSet<Warhead>() };
/** Fresh rows are merged into the pool once this many accumulate. */
const FRESH_MERGE_ROWS = 256;

const trailVisibleAt = (w: Warhead, t: number): boolean => w.launchT <= t && t <= w.detT + TRAIL_DRAIN_SEC;

export function trailRows(s: SimState): { pooled: Warhead[]; fresh: Warhead[] } {
  const t = s.t;
  const fresh: Warhead[] = [];
  let inPool = 0; // rows of this state already pooled
  for (const f of s.inFlight) {
    if (pool.member.has(f.w)) inPool++;
    else fresh.push(f.w);
  }
  for (const r of s.recent) {
    if (r.age > TRAIL_DRAIN_SEC) continue;
    if (pool.member.has(r.w)) inPool++;
    else fresh.push(r.w);
  }
  let live = 0;
  for (const w of pool.rows) if (trailVisibleAt(w, t)) live++;
  // More time-visible rows than this state's pooled rows: rows from another scenario are pooled. Rebuild.
  const foreign = live > inPool;
  const idle = pool.rows.length - live;
  if (foreign || (idle > 256 && idle * 2 > pool.rows.length)) {
    const rows: Warhead[] = [];
    for (const f of s.inFlight) rows.push(f.w);
    for (const r of s.recent) if (r.age <= TRAIL_DRAIN_SEC) rows.push(r.w);
    pool.rows = rows;
    pool.member = new WeakSet(rows);
    return { pooled: pool.rows, fresh: [] };
  }
  if (fresh.length >= FRESH_MERGE_ROWS) {
    for (const w of fresh) pool.member.add(w);
    pool.rows = appendRows(pool.rows, fresh);
    return { pooled: pool.rows, fresh: [] };
  }
  return { pooled: pool.rows, fresh };
}

interface TrajectoriesLayerProps {
  data: Warhead[];
  fresh: Warhead[];
  t: number;
  width: number;
  actorColors: Record<string, RGB>;
  colorKey: string;
  /** Lofted 3D paths (globe view). */
  globe: boolean;
}

/** Pooled + fresh trail rows drawn with the same shader. */
class TrajectoriesLayer extends CompositeLayer<TrajectoriesLayerProps> {
  static layerName = 'TrajectoriesLayer';
  static defaultProps: DefaultProps<TrajectoriesLayerProps> = {
    fresh: { type: 'array', value: [] },
    t: 0,
    width: 1.5,
    actorColors: { type: 'object', value: {} },
    colorKey: '',
    globe: false,
  };

  renderLayers() {
    const { data, fresh, t, width, actorColors, colorKey: ckey, globe } = this.props;
    const rgba: RGBA = [0, 0, 0, 0];
    const common = {
      getPath: globe ? loftedPath : (w: Warhead) => w.path as unknown as [number, number][],
      getTimestamps: trailTimestamps,
      getTrail: (w: Warhead) => [trailLength(w), w.detT],
      currentTime: t,
      trailLength: 1, // per-warhead via getTrail
      fadeTrail: true,
      getColor: (w: Warhead) => {
        const c = actorColors[w.actor] ?? FALLBACK_COLOR;
        return mixInto(rgba, c, c, 0, 150);
      },
      widthUnits: 'pixels' as const,
      getWidth: width,
      capRounded: true,
      parameters: ADDITIVE,
      pickable: false,
      updateTriggers: { getColor: ckey, getPath: globe },
    };
    return [
      new WarheadTrailsLayer<Warhead>(
        this.getSubLayerProps({ id: 'pooled', data, visible: data.length > 0, _dataDiff: appendDiff, ...common }),
      ),
      new WarheadTrailsLayer<Warhead>(this.getSubLayerProps({ id: 'fresh', data: fresh, visible: fresh.length > 0, ...common })),
    ];
  }
}

// ---------------------------------------------------------------- rings / markers data (stable while unchanged)

const detCache = { rows: [] as Warhead[] };
/** Stable container for `s.detonated` (a fresh slice every frame): changes only when detonations are added. */
function detonatedRows(det: Warhead[]): Warhead[] {
  const prev = detCache.rows;
  if (prev.length === det.length && prev[0] === det[0] && prev[prev.length - 1] === det[det.length - 1]) return prev;
  const isAppend = prev.length > 0 && prev.length < det.length && det[0] === prev[0] && det[prev.length - 1] === prev[prev.length - 1];
  detCache.rows = isAppend ? appendRows(prev, det.slice(prev.length)) : det.slice();
  return detCache.rows;
}

// ---------------------------------------------------------------- fallout

/** Sim time for shaders that animate on the GPU (fallout growth). */
const simTimeUniforms = {
  name: 'simTime',
  vs: `layout(std140) uniform simTimeUniforms { float currentTime; } simTime;\n`,
  fs: `layout(std140) uniform simTimeUniforms { float currentTime; } simTime;\n`,
  uniformTypes: { currentTime: 'f32' },
} as const;

export interface PlumeRow {
  /** Full-grown band ellipse, longitudes unwrapped around the ground zero. */
  polygon: LngLat[];
  band: FalloutBand;
  /** [gz lng, gz lat, wind bearing (rad), detonation t]. */
  params: [number, number, number, number];
  /** Wind-axis core of the band (ground zero → most of the band length, unwrapped) and its width in metres. */
  axis: LngLat[];
  axisWidthM: number;
}

/** Core length and width as fractions of the band ellipse's length and width (stays inside the ellipse). */
const CORE_LENGTH_FRACTION = 0.85;
const CORE_WIDTH_FRACTION = 0.4;

/**
 * Shader injection shared by the plume fill and outline: per vertex, the downwind distance (km) from ground zero;
 * per fragment, everything beyond the growing front (wind speed × hours since detonation, flat cut, as in
 * `plumePolygon`) is discarded.
 */
const FALLOUT_CLIP_INJECT = {
  'vs:#decl': `\
in vec4 falloutParams;
out float vDownwindKm;
out float vDetT;
`,
  'vs:#main-end': `\
vec2 dDeg = geometry.worldPosition.xy - falloutParams.xy;
vec2 dKm = vec2(dDeg.x * 111.32 * cos(radians(falloutParams.y)), dDeg.y * 110.57);
vDownwindKm = dot(dKm, vec2(sin(falloutParams.z), cos(falloutParams.z)));
vDetT = falloutParams.w;
`,
  'fs:#decl': `\
in float vDownwindKm;
in float vDetT;
`,
  'fs:DECKGL_FILTER_COLOR': `\
float frontKm = ${FALLOUT_WIND_KMH.toFixed(3)} * (simTime.currentTime - vDetT) / 3600.0;
if (frontKm <= 0.0 || vDownwindKm > frontKm) discard;
`,
};
const FALLOUT_PARAMS_ATTRIBUTE = {
  falloutParams: { size: 4, stepMode: 'dynamic', accessor: 'getParams', defaultValue: [0, 0, 0, 0] },
} as never;

type FalloutExtraProps = { currentTime: number; getParams: (r: PlumeRow) => number[] };
const FALLOUT_EXTRA_DEFAULTS = {
  currentTime: 0,
  getParams: { type: 'accessor', value: [0, 0, 0, 0] },
} as DefaultProps;

/** Plume fill: static full ellipses, clipped per fragment from sim time (tessellated once per surface burst). */
class FalloutFillLayer extends SolidPolygonLayer<PlumeRow, FalloutExtraProps> {
  static layerName = 'FalloutFillLayer';
  static defaultProps = FALLOUT_EXTRA_DEFAULTS;

  getShaders(type: 'top' | 'side') {
    const shaders = super.getShaders(type);
    shaders.modules = [...shaders.modules, simTimeUniforms];
    shaders.inject = mergeInject(shaders.inject, FALLOUT_CLIP_INJECT);
    return shaders;
  }

  initializeState() {
    super.initializeState();
    this.getAttributeManager()!.add(FALLOUT_PARAMS_ATTRIBUTE);
  }

  draw(params: Parameters<SolidPolygonLayer['draw']>[0]) {
    for (const model of this.getModels()) model.shaderInputs.setProps({ simTime: { currentTime: this.props.currentTime } });
    super.draw(params);
  }
}

/** Plume outline (closed ellipse, ≥ 1 px), clipped like the fill; keeps 1–3 px wide plumes visible at regional zoom. */
class FalloutOutlineLayer extends PathLayer<PlumeRow, FalloutExtraProps> {
  static layerName = 'FalloutOutlineLayer';
  static defaultProps = FALLOUT_EXTRA_DEFAULTS;

  getShaders() {
    const shaders = super.getShaders();
    shaders.modules = [...shaders.modules, simTimeUniforms];
    shaders.inject = mergeInject(shaders.inject, FALLOUT_CLIP_INJECT);
    return shaders;
  }

  initializeState() {
    super.initializeState();
    this.getAttributeManager()!.add(FALLOUT_PARAMS_ATTRIBUTE);
  }

  draw(params: Parameters<PathLayer['draw']>[0]) {
    for (const model of this.getModels()) model.shaderInputs.setProps({ simTime: { currentTime: this.props.currentTime } });
    super.draw(params);
  }
}

interface FalloutLayerProps {
  /** Plume rows (stable, append-only container). */
  data: PlumeRow[];
  currentTime: number;
}

/** Fallout plumes: translucent band fills, thin outlines and a wind-axis core (lethal/severe) with a minimum pixel width. */
class FalloutLayer extends CompositeLayer<FalloutLayerProps> {
  static layerName = 'FalloutLayer';
  static defaultProps: DefaultProps<FalloutLayerProps> = { currentTime: 0 };

  renderLayers() {
    const { data, currentTime } = this.props;
    const shared = {
      data,
      _dataDiff: appendDiff,
      getParams: (r: PlumeRow) => r.params,
      currentTime,
      parameters: NO_DEPTH,
      pickable: false,
    };
    return [
      new FalloutFillLayer(
        this.getSubLayerProps({
          id: 'fill',
          ...shared,
          getPolygon: (r: PlumeRow) => r.polygon as unknown as [number, number][],
          getFillColor: (r: PlumeRow) => SIM_COLORS.fallout[r.band],
          filled: true,
          extruded: false,
        }),
      ),
      new FalloutOutlineLayer(
        this.getSubLayerProps({
          id: 'outline',
          ...shared,
          getPath: (r: PlumeRow) => r.polygon as unknown as [number, number][],
          _pathType: 'loop',
          getColor: (r: PlumeRow) => SIM_COLORS.falloutOutline[r.band],
          getWidth: 1,
          widthUnits: 'pixels',
          widthMinPixels: 1,
        }),
      ),
      new FalloutOutlineLayer(
        this.getSubLayerProps({
          id: 'core',
          ...shared,
          getPath: (r: PlumeRow) => r.axis as unknown as [number, number][],
          getColor: (r: PlumeRow) => SIM_COLORS.falloutCore[r.band],
          getWidth: (r: PlumeRow) => r.axisWidthM,
          widthUnits: 'meters',
          widthMinPixels: 2.5,
          capRounded: true,
        }),
      ),
    ];
  }
}

const plumeCache = new WeakMap<Warhead, { wind: number; rows: PlumeRow[] }>();
/** Full-grown band polygons of one surface burst (cached per warhead and wind). */
function plumesOf(w: Warhead, wind: number): PlumeRow[] {
  const cached = plumeCache.get(w);
  if (cached && cached.wind === wind) return cached.rows;
  const rows: PlumeRow[] = [];
  for (const band of FALLOUT_BANDS) {
    const fullHours = plumeLengthKm(band, w.yieldKt) / FALLOUT_WIND_KMH + 1;
    const polygon = plumePolygon(w.to, w.yieldKt, wind, band, fullHours);
    if (polygon.length < 3) continue;
    const lengthKm = plumeLengthKm(band, w.yieldKt);
    rows.push({
      polygon,
      band,
      params: [w.to[0], w.to[1], (wind * Math.PI) / 180, w.detT],
      axis: unwrapPath([w.to, destination(w.to, wind, lengthKm * CORE_LENGTH_FRACTION)]),
      axisWidthM: lengthKm * FALLOUT_WIDTH_RATIO * CORE_WIDTH_FRACTION * 1000,
    });
  }
  plumeCache.set(w, { wind, rows });
  return rows;
}

const falloutCache = { rows: [] as PlumeRow[], scanned: 0, first: null as Warhead | null, wind: '', seen: new Set<string>() };

/**
 * Plume rows of the surface bursts detonated so far (stable, append-only container). A burst with the same
 * ground zero, yield and wind as an earlier one adds nothing: its plume is a later copy of the same shape,
 * so it is skipped (keeps stacked salvoes from saturating to an opaque blob and saves tessellation).
 */
export function falloutRows(s: SimState, windOverrideDeg?: number): PlumeRow[] {
  const det = s.detonated;
  const windKey = String(windOverrideDeg ?? '');
  const c = falloutCache;
  const fresh = c.wind !== windKey || det.length < c.scanned || (det.length > 0 && c.first !== det[0]) || (c.scanned > 0 && det.length === 0);
  const start = fresh ? 0 : c.scanned;
  if (!fresh && start === det.length) return c.rows;
  if (fresh) c.seen = new Set();
  const added: PlumeRow[] = [];
  for (let i = start; i < det.length; i++) {
    const w = det[i]!;
    if (w.burst !== 'surface') continue;
    const wind = windBearingDeg(w.to[1], windOverrideDeg);
    const key = `${w.to[0]},${w.to[1]},${w.yieldKt},${wind}`;
    if (c.seen.has(key)) continue;
    c.seen.add(key);
    added.push(...plumesOf(w, wind));
  }
  c.rows = fresh ? added : added.length > 0 ? appendRows(c.rows, added) : c.rows;
  c.scanned = det.length;
  c.first = det[0] ?? null;
  c.wind = windKey;
  return c.rows;
}

// ---------------------------------------------------------------- detonation visuals

type Recent = SimState['recent'][number];

const easeOutCubic = (x: number): number => 1 - (1 - x) ** 3;
const flashFront = (r: EffectRadii, age: number): number =>
  r.fireball + (r.psi1 - r.fireball) * easeOutCubic(Math.min(1, Math.max(0, age) / FLASH_SEC));

function mixInto(out: RGBA, a: RGB, b: RGB, k: number, alpha: number): RGBA {
  out[0] = a[0] + (b[0] - a[0]) * k;
  out[1] = a[1] + (b[1] - a[1]) * k;
  out[2] = a[2] + (b[2] - a[2]) * k;
  out[3] = alpha;
  return out;
}
/** White → amber → orange → red over the flash lifetime. */
function flashColor(out: RGBA, age: number, alpha: number): RGBA {
  const C = SIM_COLORS;
  if (age < 1.5) return mixInto(out, C.flashHot, C.flashAmber, age / 1.5, alpha);
  if (age < 6) return mixInto(out, C.flashAmber, C.flashOrange, (age - 1.5) / 4.5, alpha);
  return mixInto(out, C.flashOrange, C.flashRed, Math.min(1, (age - 6) / (FLASH_SEC - 6)), alpha);
}

const flashAlpha = (age: number): number => (age >= FLASH_SEC ? 0 : 255 * (1 - age / FLASH_SEC) ** 2);
/** Bloom size in pixels, so detonations read at world zoom; grows slightly with yield. */
const bloomPixels = (w: Warhead): number => 7 + 5 * Math.log10(1 + w.yieldKt / 50);

/** Rings flare after a detonation and settle to their persistent alpha after this many sim seconds. */
const RING_SETTLE_SEC = FLASH_SEC * 2;
/** Ground-zero markers glow brighter for this long (the `recent` window). */
const MARKER_SETTLE_SEC = 60;

/** Number of sorted detonations with `detT <= limit`. */
function countUpTo(det: Warhead[], limit: number): number {
  let lo = 0;
  let hi = det.length;
  while (lo < hi) {
    const m = (lo + hi) >>> 1;
    if (det[m]!.detT <= limit) lo = m + 1;
    else hi = m;
  }
  return lo;
}

/**
 * Splits detonations into a settled prefix (stable, append-only container: static colours, no per-frame
 * attribute work) and the fresh tail (small, recoloured every frame).
 */
function splitByAge(cache: { rows: Warhead[] }, det: Warhead[], t: number, settleSec: number): [Warhead[], Warhead[]] {
  const k = countUpTo(det, t - settleSec);
  const prev = cache.rows;
  const same = (n: number) => n === 0 || (prev[0] === det[0] && prev[n - 1] === det[n - 1]);
  if (!(prev.length === k && same(k))) {
    cache.rows = prev.length > 0 && prev.length < k && same(prev.length) ? appendRows(prev, det.slice(prev.length, k)) : det.slice(0, k);
  }
  return [cache.rows, det.slice(k)];
}

// Layer instances are recreated every frame; containers that must stay stable live at module level.
const settledMarkers = { rows: [] as Warhead[] };
const settledRings = { rows: [] as Warhead[] };

/**
 * Scale for the pixel floors of ground-zero markers and rings: full size from zoom 4 (regional) in, shrinking to
 * half at world zoom, so hundreds of detonations in one region stay separate dots instead of merging into a blob.
 * Quantized so that zooming re-renders the layers only when the value changes.
 */
export function pixelFloorScale(zoom: number): number {
  const f = Math.min(1, Math.max(0, (zoom - 2) / 2));
  return Math.round((0.5 + 0.5 * f) * 20) / 20;
}

/** Current floor scale of a composite layer (full size without a viewport, e.g. in tests). */
const floorScaleOf = (layer: { context?: { viewport?: { zoom: number } } }): number => pixelFloorScale(layer.context?.viewport?.zoom ?? 20);

/** Re-render a composite layer on zoom only when its pixel-floor scale changes. */
function floorScaleChanged(layer: { state: unknown }, params: UpdateParameters<Layer>): boolean {
  if (!params.changeFlags.viewportChanged) return false;
  const st = layer.state as { floorScale?: number } | null;
  return !!st && st.floorScale !== pixelFloorScale(params.context.viewport.zoom);
}

interface DetonationLayerProps {
  recent: Recent[];
  /** Settled ground-zero markers (stable, append-only) and the fresh tail. */
  markers: Warhead[];
  freshMarkers: Warhead[];
  t: number;
  quality: 'high' | 'normal';
}

/** Detonation flashes (recent) plus a persistent ember marker at every ground zero (independent of labels/rings). */
class DetonationLayer extends CompositeLayer<DetonationLayerProps> {
  static layerName = 'DetonationLayer';
  static defaultProps: DefaultProps<DetonationLayerProps> = {
    recent: { type: 'array', value: [] },
    markers: { type: 'array', value: [] },
    freshMarkers: { type: 'array', value: [] },
    t: 0,
    quality: 'high',
  };

  shouldUpdateState(params: UpdateParameters<this>): boolean {
    return super.shouldUpdateState(params) || floorScaleChanged(this, params as UpdateParameters<Layer>);
  }

  renderLayers() {
    const { recent, markers: settled, freshMarkers: fresh, t, quality } = this.props;
    const high = quality === 'high';
    const floor = floorScaleOf(this);
    (this.state as { floorScale?: number }).floorScale = floor;
    const tBucket = Math.floor(t * 4);
    const rgba: RGBA = [0, 0, 0, 0];
    const flashing = recent.filter((r) => r.age < FLASH_SEC);
    const marker = {
      getPosition: (w: Warhead) => w.to,
      getRadius: (high ? 6 : 5) * floor,
      radiusUnits: 'pixels' as const,
      // Normal blending: the ember must cover (not brighten) a white city dot underneath.
      parameters: NO_DEPTH,
      pickable: false,
    };
    return [
      new EmberScatterLayer<Warhead>(
        this.getSubLayerProps({
          id: 'markers',
          data: settled,
          visible: settled.length > 0,
          _dataDiff: appendDiff,
          getFillColor: [...SIM_COLORS.ember, 150],
          ...marker,
        }),
      ),
      new EmberScatterLayer<Warhead>(
        this.getSubLayerProps({
          id: 'markers-fresh',
          data: fresh,
          visible: fresh.length > 0,
          getFillColor: (w: Warhead) => {
            const boost = Math.max(0, 1 - (t - w.detT) / MARKER_SETTLE_SEC);
            return mixInto(rgba, SIM_COLORS.ember, SIM_COLORS.flashAmber, boost, 150 + 105 * boost);
          },
          updateTriggers: { getFillColor: tBucket },
          ...marker,
        }),
      ),
      new GlowScatterLayer<Recent>(
        this.getSubLayerProps({
          id: 'blast',
          data: flashing,
          visible: flashing.length > 0,
          getPosition: (r: Recent) => r.w.to,
          getRadius: (r: Recent) => flashFront(radiiFor(r.w), r.age) * 1000,
          radiusUnits: 'meters',
          radiusMinPixels: 3,
          getFillColor: (r: Recent) => flashColor(rgba, r.age, flashAlpha(r.age)),
          parameters: ADDITIVE,
          pickable: false,
          updateTriggers: { getRadius: tBucket, getFillColor: tBucket },
        }),
      ),
      new GlowScatterLayer<Recent>(
        this.getSubLayerProps({
          id: 'bloom',
          data: flashing,
          visible: flashing.length > 0,
          getPosition: (r: Recent) => r.w.to,
          getRadius: (r: Recent) =>
            bloomPixels(r.w) * (high ? 1.6 : 1) * (0.55 + 0.9 * easeOutCubic(Math.min(1, r.age / 6))),
          radiusUnits: 'pixels',
          getFillColor: (r: Recent) => flashColor(rgba, r.age, flashAlpha(r.age) * (high ? 0.9 : 0.7)),
          parameters: ADDITIVE,
          pickable: false,
          updateTriggers: { getRadius: tBucket, getFillColor: tBucket },
        }),
      ),
    ];
  }
}

interface RingsLayerProps {
  /** Every detonation so far (one entry per detonation, four ring rows each). */
  data: Warhead[];
  /** `data` split into the settled prefix (stable, append-only) and the fresh tail. */
  settled: Warhead[];
  fresh: Warhead[];
  t: number;
}

type RingKey = 'psi20' | 'psi5' | 'thermal3rd' | 'psi1';
/**
 * Ring styles. `minPx` is the smallest on-screen radius: at regional/world zoom the true radii shrink to a pixel
 * or two, so each ring keeps a graded minimum and a settled detonation still reads as small concentric rings
 * around its ember marker (6 px). At city zoom the true radii are far larger and the minimum has no effect.
 * Below regional zoom the floors shrink with `pixelFloorScale`, so dense clusters stay legible at world zoom.
 */
export const RINGS: { key: RingKey; color: RGB; settled: number; peak: number; width: number; minPx: number }[] = [
  { key: 'psi1', color: SIM_COLORS.psi1, settled: 60, peak: 150, width: 0.9, minPx: 9 },
  { key: 'thermal3rd', color: SIM_COLORS.thermal, settled: 62, peak: 180, width: 1, minPx: 7 },
  { key: 'psi5', color: SIM_COLORS.psi5, settled: 70, peak: 210, width: 1.1, minPx: 5 },
  { key: 'psi20', color: SIM_COLORS.psi20, settled: 84, peak: 235, width: 1.3, minPx: 3 },
];

/** Scatterplot with a per-row minimum radius in pixels (`getMinPixels`), on top of the layer-wide `radiusMinPixels`. */
class RingScatterLayer<D = unknown> extends ScatterplotLayer<D, { getMinPixels: (d: D, info: RowInfo) => number }> {
  static layerName = 'RingScatterLayer';
  static defaultProps = { getMinPixels: { type: 'accessor', value: 0 } } as DefaultProps;

  getShaders() {
    const shaders = super.getShaders();
    const clampFrom = 'scatterplot.radiusMinPixels, scatterplot.radiusMaxPixels';
    const attrFrom = 'in float instanceRadius;';
    if (!shaders.vs.includes(attrFrom) || !shaders.vs.includes(clampFrom)) throw new Error('RingScatterLayer: unexpected scatterplot vertex shader');
    shaders.vs = shaders.vs
      .replace(attrFrom, `${attrFrom}\nin float instanceMinPixels;`)
      .replace(clampFrom, 'max(scatterplot.radiusMinPixels, instanceMinPixels), scatterplot.radiusMaxPixels');
    return shaders;
  }

  initializeState() {
    super.initializeState();
    this.getAttributeManager()!.addInstanced({ instanceMinPixels: { size: 1, accessor: 'getMinPixels', defaultValue: 0 } } as never);
  }
}

/** Four ring rows per detonation (index >> 2 = detonation, index & 3 = ring), as one draw call. */
interface RingView {
  length: number;
  src: Warhead[];
}
const ringViews = new WeakMap<Warhead[], RingView>();
function ringView(src: Warhead[]): RingView {
  let v = ringViews.get(src);
  if (!v) {
    v = { length: src.length * RINGS.length, src };
    ringViews.set(src, v);
    const info = appended.get(src);
    const pv = info && ringViews.get(info.prev as Warhead[]);
    if (info && pv) appended.set(v, { prev: pv, start: info.start * RINGS.length });
  }
  return v;
}
type RowInfo = { index: number; data: unknown };
const ringOf = (i: RowInfo) => RINGS[i.index & 3]!;
const warheadOf = (i: RowInfo) => (i.data as RingView).src[i.index >> 2]!;
const NO_FILL: RGBA = [0, 0, 0, 0];

/**
 * Effect rings (meters), four per detonation: each ring lights up when the expanding flash front reaches it,
 * then settles to a persistent low alpha. The thermal ring carries a faint scorch fill.
 */
class RingsLayer extends CompositeLayer<RingsLayerProps> {
  static layerName = 'RingsLayer';
  static defaultProps: DefaultProps<RingsLayerProps> = {
    settled: { type: 'array', value: [] },
    fresh: { type: 'array', value: [] },
    t: 0,
  };

  shouldUpdateState(params: UpdateParameters<this>): boolean {
    return super.shouldUpdateState(params) || floorScaleChanged(this, params as UpdateParameters<Layer>);
  }

  renderLayers() {
    const { settled, fresh, t } = this.props;
    const tBucket = Math.floor(t * 4);
    const floor = floorScaleOf(this);
    (this.state as { floorScale?: number }).floorScale = floor;
    const rgba: RGBA = [0, 0, 0, 0];
    const common = {
      getPosition: (_: unknown, i: RowInfo) => warheadOf(i).to,
      getRadius: (_: unknown, i: RowInfo) => radiiFor(warheadOf(i))[ringOf(i).key] * 1000,
      radiusUnits: 'meters' as const,
      stroked: true,
      filled: true,
      getFillColor: (_: unknown, i: RowInfo) => (ringOf(i).key === 'thermal3rd' ? SIM_COLORS.scorch : NO_FILL),
      lineWidthUnits: 'pixels' as const,
      getLineWidth: (_: unknown, i: RowInfo) => ringOf(i).width,
      lineWidthMinPixels: 1,
      getMinPixels: (_: unknown, i: RowInfo) => ringOf(i).minPx * floor,
      parameters: NO_DEPTH,
      pickable: false,
    };
    const settledView = ringView(settled);
    const freshView: RingView = { length: fresh.length * RINGS.length, src: fresh };
    return [
      new RingScatterLayer(
        this.getSubLayerProps({
          id: 'settled',
          data: settledView,
          visible: settled.length > 0,
          _dataDiff: appendDiff,
          getLineColor: (_: unknown, i: RowInfo) => {
            const ring = ringOf(i);
            return mixInto(rgba, ring.color, ring.color, 0, ring.settled);
          },
          updateTriggers: { getMinPixels: floor },
          ...common,
        }),
      ),
      new RingScatterLayer(
        this.getSubLayerProps({
          id: 'fresh',
          data: freshView,
          visible: fresh.length > 0,
          getLineColor: (_: unknown, i: RowInfo) => {
            const ring = ringOf(i);
            const w = warheadOf(i);
            const age = t - w.detT;
            const r = radiiFor(w);
            if (age < FLASH_SEC && flashFront(r, age) < r[ring.key]) return NO_FILL;
            const k = Math.max(0, 1 - age / RING_SETTLE_SEC) ** 2;
            return mixInto(rgba, ring.color, SIM_COLORS.flashHot, k * 0.35, ring.settled + (ring.peak - ring.settled) * k);
          },
          updateTriggers: { getLineColor: tBucket, getMinPixels: floor },
          ...common,
        }),
      ),
    ];
  }
}

// ---------------------------------------------------------------- heads (binary attributes, reused buffers)

const headBuf = { pos: new Float32Array(0), col: new Uint8Array(0) };
const HEAD_WHITE = 0.2;

/** Head positions/colours written into reusable typed arrays (no per-row accessor work in deck.gl). */
function headData(s: SimState, actorColors: Record<string, RGB>, globe: boolean) {
  const n = s.inFlight.length;
  const size = globe ? 3 : 2;
  if (headBuf.pos.length < n * 3) {
    const cap = Math.max(1024, n * 2);
    headBuf.pos = new Float32Array(cap * 3);
    headBuf.col = new Uint8Array(cap * 4);
  }
  const { pos, col } = headBuf;
  for (let i = 0; i < n; i++) {
    const f = s.inFlight[i]!;
    pos[i * size] = f.pos[0];
    pos[i * size + 1] = f.pos[1];
    if (globe) pos[i * size + 2] = altitudeAt(f.w, f.progress);
    const c = actorColors[f.w.actor] ?? FALLBACK_COLOR;
    col[i * 4] = c[0] + (255 - c[0]) * HEAD_WHITE;
    col[i * 4 + 1] = c[1] + (255 - c[1]) * HEAD_WHITE;
    col[i * 4 + 2] = c[2] + (255 - c[2]) * HEAD_WHITE;
    col[i * 4 + 3] = 210;
  }
  return {
    length: n,
    attributes: {
      getPosition: { value: pos, size },
      getFillColor: { value: col, size: 4, normalized: true },
    },
  };
}

// ---------------------------------------------------------------- public API

const colorKeys = new WeakMap<object, string>();
const colorKey = (c: Record<string, RGB>): string => {
  let k = colorKeys.get(c);
  if (!k) colorKeys.set(c, (k = JSON.stringify(c)));
  return k;
};
const FALLBACK_COLOR: RGB = [255, 90, 60];
/** Burned areas: a dim ember red under the rings. */
const FIRE_FILL: [number, number, number, number] = [200, 60, 20, 70];
const FIRE_LINE: [number, number, number, number] = [255, 120, 50, 120];

/**
 * Animated simulation layers for one frame. Ids are stable; draw order bottom → top:
 * fallout, fire areas, rings, trajectories, heads, flashes.
 */
export function buildSimLayers(s: SimState, opts: SimLayerOptions): Layer[] {
  const { quality, show, actorColors, windOverrideDeg } = opts;
  const globe = opts.globe === true;
  const high = quality === 'high';
  const ckey = colorKey(actorColors);
  const layers: Layer[] = [];

  if (show.fallout) {
    const plumes = falloutRows(s, windOverrideDeg);
    layers.push(
      new FalloutLayer({ id: 'fallout', data: plumes, visible: plumes.length > 0, currentTime: s.t, extensions: GLOBE_EXTENSIONS }),
    );
  }

  const markers = detonatedRows(s.detonated);
  if (show.fires !== false) {
    // The area assumed to burn (mass fires and possible firestorms), as counted for the soot estimate.
    layers.push(
      new ScatterplotLayer<Warhead>({
        id: 'fires',
        data: markers,
        visible: markers.length > 0,
        getPosition: (w) => w.to,
        getRadius: (w) => fireRadiusKm(w.yieldKt) * 1000,
        radiusUnits: 'meters',
        filled: true,
        stroked: true,
        getFillColor: FIRE_FILL,
        getLineColor: FIRE_LINE,
        lineWidthUnits: 'pixels',
        getLineWidth: 1,
        pickable: false,
        parameters: NO_DEPTH,
        extensions: GLOBE_EXTENSIONS,
      }),
    );
  }
  if (show.rings) {
    const [settled, fresh] = splitByAge(settledRings, markers, s.t, RING_SETTLE_SEC);
    layers.push(new RingsLayer({ id: 'rings', data: markers, settled, fresh, t: s.t, extensions: GLOBE_EXTENSIONS }));
  }

  if (show.trajectories) {
    const { pooled, fresh } = trailRows(s);
    layers.push(
      new TrajectoriesLayer({
        id: 'trajectories',
        data: pooled,
        fresh,
        t: s.t,
        width: high ? 1.8 : 1.4,
        actorColors,
        colorKey: ckey,
        globe,
        extensions: GLOBE_EXTENSIONS,
      }),
    );
  }

  const [settledM, freshM] = splitByAge(settledMarkers, markers, s.t, MARKER_SETTLE_SEC);
  layers.push(
    new GlowScatterLayer({
      id: 'heads',
      data: headData(s, actorColors, globe),
      visible: s.inFlight.length > 0,
      getRadius: high ? 4.5 : 3.5,
      radiusUnits: 'pixels',
      parameters: ADDITIVE,
      pickable: false,
      extensions: GLOBE_EXTENSIONS,
    }),
    new DetonationLayer({ id: 'flashes', recent: s.recent, markers: settledM, freshMarkers: freshM, t: s.t, quality, extensions: GLOBE_EXTENSIONS }),
  );

  return layers;
}

/**
 * Drops every cached container (trail pool, detonation/fallout/settled caches). Layer output is a function of
 * the state alone either way (the caches detect seeks and foreign rows); calling this on a scenario load just
 * releases the previous scenario's rows and forces full uploads instead of diffs.
 */
export function resetSimLayerCaches(): void {
  pool.rows = [];
  pool.member = new WeakSet();
  detCache.rows = [];
  settledMarkers.rows = [];
  settledRings.rows = [];
  falloutCache.rows = [];
  falloutCache.scanned = 0;
  falloutCache.first = null;
  falloutCache.wind = '';
  falloutCache.seen = new Set();
}

/** Total yield (kt) of warheads that detonated in (prevT, t]; 0 when time did not move forward. */
export function newDetonationYieldKt(s: SimState, prevT: number): number {
  if (!(s.t > prevT)) return 0;
  let kt = 0;
  for (let i = s.recent.length - 1; i >= 0; i--) {
    const r = s.recent[i]!;
    if (r.w.detT <= prevT) break;
    kt += r.w.yieldKt;
  }
  return kt;
}
