import { CELL_DEG, TILE_CELLS, TILE_DEG, cellCenter, tilesInRadius, type PopTile, type PopTileProvider } from '../data/population';
import { applyProb, isAffected, promptProbabilities, type CellProb } from './casualty';
import { fireRadiusKm, radiusForFluence, radiusForPsi } from './effects';
import { arrivalHours, bandAt, plumeLengthKm, windBearingDeg } from './fallout';
import { destination, haversineKm, type LngLat } from './geo';
import { AFFECTED_FLUENCE_CAL_CM2, AFFECTED_PSI, DAMAGE_MODERATE_PSI, DAMAGE_SEVERE_PSI, FALLOUT_BAND_PROB, FALLOUT_HORIZON_H, FALLOUT_LATER_DEATH, FALLOUT_SHELTERED_BAND, FALLOUT_UPWIND_OFFSET, FALLOUT_WIDTH_RATIO } from './params';
import { popScale } from './period';
import type { CasualtyResult, DetonationImpact, ExpandedScenario } from './types';

const HOURS = FALLOUT_HORIZON_H + 1;
const KM_PER_DEG = 111.195;

/** Cell state is stored in lazily created BLOCK x BLOCK cell blocks, so memory scales with the populated area actually hit. */
const BLOCK = 20;
const BLOCKS_PER_SIDE = TILE_CELLS / BLOCK;

interface Block {
  u: Float32Array; // uninjured fraction of the cell's population
  i: Float32Array; // injured fraction; dead = 1 - u - i
  aff: Uint8Array; // 1 once the cell has counted toward some detonation's `affected`
  fire: Uint8Array; // 1 once the cell has counted toward some detonation's `firePop`
  later: Float32Array; // highest days-3–14 fallout death share applied to the cell so far
  dmg: Uint8Array; // building damage class counted so far: 0 none, 1 moderate, 2 severe
}

/** Geographic box; longitudes may extend past ±180 (unwrapped around the centre). */
interface Box {
  latMin: number;
  latMax: number;
  lngMin: number;
  lngMax: number;
}

class CellStore {
  private tiles = new Map<string, Array<Block | undefined>>();

  block(key: string, row: number, col: number): Block {
    let blocks = this.tiles.get(key);
    if (!blocks) {
      blocks = new Array<Block | undefined>(BLOCKS_PER_SIDE * BLOCKS_PER_SIDE);
      this.tiles.set(key, blocks);
    }
    const b = Math.floor(row / BLOCK) * BLOCKS_PER_SIDE + Math.floor(col / BLOCK);
    let blk = blocks[b];
    if (!blk) {
      blk = { u: new Float32Array(BLOCK * BLOCK).fill(1), i: new Float32Array(BLOCK * BLOCK), aff: new Uint8Array(BLOCK * BLOCK), fire: new Uint8Array(BLOCK * BLOCK), later: new Float32Array(BLOCK * BLOCK), dmg: new Uint8Array(BLOCK * BLOCK) };
      blocks[b] = blk;
    }
    return blk;
  }
}

const inBlock = (row: number, col: number): number => (row % BLOCK) * BLOCK + (col % BLOCK);

export { fireRadiusKm };

/** Lat/lng box around a circle (full longitude range near the poles). */
function circleBox(c: LngLat, rKm: number): Box {
  const dLat = rKm / KM_PER_DEG;
  const latMin = Math.max(-90, c[1] - dLat);
  const latMax = Math.min(90, c[1] + dLat);
  const cos = Math.cos((Math.max(Math.abs(latMin), Math.abs(latMax)) * Math.PI) / 180);
  const dLng = latMin <= -90 || latMax >= 90 || cos < 1e-6 ? 180 : rKm / (KM_PER_DEG * cos);
  return dLng >= 180 ? { latMin, latMax, lngMin: -180, lngMax: 180 } : { latMin, latMax, lngMin: c[0] - dLng, lngMax: c[0] + dLng };
}

/** Calls `fn(row, colLo, colHi)` for each row of `tile` intersecting `box`, once per longitude wrap (-360/0/+360). */
function forEachRowSpan(tile: PopTile, box: Box, fn: (row: number, colLo: number, colHi: number) => void): void {
  const west = tile.lonIdx * TILE_DEG - 180;
  const north = (tile.latIdx + 1) * TILE_DEG - 90;
  const rowLo = Math.max(0, Math.floor((north - box.latMax) / CELL_DEG));
  const rowHi = Math.min(TILE_CELLS - 1, Math.floor((north - box.latMin) / CELL_DEG));
  if (rowLo > rowHi) return;
  const full = box.lngMax - box.lngMin >= 360;
  for (const shift of full ? [0] : [-360, 0, 360]) {
    const colLo = full ? 0 : Math.max(0, Math.floor((box.lngMin + shift - west) / CELL_DEG));
    const colHi = full ? TILE_CELLS - 1 : Math.min(TILE_CELLS - 1, Math.floor((box.lngMax + shift - west) / CELL_DEG));
    if (colLo > colHi) continue;
    for (let row = rowLo; row <= rowHi; row++) fn(row, colLo, colHi);
  }
}

/** Lat/lng box of the light-band fallout ellipse (sampled outline plus one cell of margin). */
function plumeBox(gz: LngLat, yieldKt: number, bearing: number): { box: Box; reachKm: number } {
  const L = plumeLengthKm('light', yieldKt);
  const a = L / 2;
  const s0 = a - FALLOUT_UPWIND_OFFSET * L;
  const b = (FALLOUT_WIDTH_RATIO * L) / 2;
  let latMin = gz[1];
  let latMax = gz[1];
  let lngMin = gz[0];
  let lngMax = gz[0];
  const n = 128;
  for (let k = 0; k < n; k++) {
    const th = (2 * Math.PI * k) / n;
    const s = s0 + a * Math.cos(th);
    const c = b * Math.sin(th);
    const p = destination(gz, bearing + (Math.atan2(c, s) * 180) / Math.PI, Math.hypot(s, c));
    const lng = gz[0] + ((((p[0] - gz[0] + 180) % 360) + 360) % 360) - 180;
    latMin = Math.min(latMin, p[1]);
    latMax = Math.max(latMax, p[1]);
    lngMin = Math.min(lngMin, lng);
    lngMax = Math.max(lngMax, lng);
  }
  // Sampling can cut corners slightly; pad by a fraction of the extent plus one cell.
  const padLat = 0.01 * (latMax - latMin) + CELL_DEG;
  const padLng = 0.01 * (lngMax - lngMin) + CELL_DEG;
  return {
    box: { latMin: latMin - padLat, latMax: latMax + padLat, lngMin: lngMin - padLng, lngMax: lngMax + padLng },
    reachKm: Math.hypot(s0 + a, b),
  };
}

/**
 * Cell-exact casualties. Every warhead's prompt effects (blast, thermal, initial radiation) are applied in
 * detT order to each populated GHSL cell's survivor state; then fallout is applied for surface bursts.
 *
 * Approximation: the fallout pass runs after all prompt effects, so fallout always acts on the post-attack
 * population even if a later prompt detonation (in scenario time) would hit the same cell after the plume arrived.
 *
 * Per-impact `deaths`/`injured` and the fallout series are exact signed deltas of that detonation; `injured` can be
 * negative when the detonation kills more previously injured people than it newly injures. Summing all deltas
 * gives the exact totals.
 */
export interface CasualtyOptions {
  /** Country (ISO alpha-3) of a ground zero, null at sea; stored on each impact and used for the period scale. */
  countryOf?: (at: LngLat) => string | null;
}

export async function computeCasualties(
  x: ExpandedScenario,
  provider: PopTileProvider,
  onProgress?: (f: number) => void,
  tileCache: Map<string, PopTile | null> = new Map(),
  opts: CasualtyOptions = {},
): Promise<CasualtyResult> {
  const ws = x.warheads;
  const n = ws.length;
  const isos = ws.map((w) => opts.countryOf?.(w.to) ?? null);
  // People in the scenario's year (see period.ts): one factor per detonation, from its ground zero's country.
  const scales = isos.map((iso) => popScale(iso, x.scenario.populationYear));
  const store = new CellStore();
  const tiles = tileCache; // decoded tiles; a caller may keep it across runs
  const getTile = async (key: string): Promise<PopTile | null> => {
    if (!provider.has(key)) return null;
    if (!tiles.has(key)) tiles.set(key, await provider.get(key));
    return tiles.get(key) ?? null;
  };

  // One buffer for all fallout series (transferable in one piece).
  const series = new Float32Array(n * 2 * HOURS);
  const impacts: DetonationImpact[] = ws.map((w, k) => ({
    warheadId: w.id,
    deaths: 0,
    injured: 0,
    affected: 0,
    firePop: 0,
    severePop: 0,
    moderatePop: 0,
    iso: isos[k] ?? null,
    falloutLaterDeaths: 0,
    falloutDeathsByHour: series.subarray(2 * k * HOURS, (2 * k + 1) * HOURS),
    falloutInjuredByHour: series.subarray((2 * k + 1) * HOURS, (2 * k + 2) * HOURS),
  }));

  const surface = ws.flatMap((w, k) => (w.burst === 'surface' ? [k] : []));
  const totalSteps = n + surface.length;
  let done = 0;
  let lastPct = -1;
  const step = (): void => {
    done++;
    const pct = totalSteps === 0 ? 100 : Math.floor((100 * done) / totalSteps);
    if (onProgress && pct > lastPct) {
      lastPct = pct;
      onProgress(pct / 100);
    }
  };

  // Set by apply(): people newly dead and change in injured for the last cell.
  let dDead = 0;
  let dInj = 0;
  const apply = (blk: Block, j: number, pop: number, p: CellProb): void => {
    const u0 = blk.u[j]!;
    const i0 = blk.i[j]!;
    const s = applyProb({ u: u0, i: i0 }, p);
    blk.u[j] = s.u;
    blk.i[j] = s.i;
    // Deltas from the stored (float32) values so per-cell totals telescope exactly.
    const u1 = blk.u[j]!;
    const i1 = blk.i[j]!;
    dDead = pop * (u0 + i0 - u1 - i1);
    dInj = pop * (i1 - i0);
  };

  // Prompt effects.
  for (let k = 0; k < n; k++) {
    const w = ws[k]!;
    const imp = impacts[k]!;
    const gz = w.to;
    const scale = scales[k]!;
    const rFire = fireRadiusKm(w.yieldKt);
    const rSevere = radiusForPsi(DAMAGE_SEVERE_PSI, w.yieldKt, w.burst);
    const rModerate = radiusForPsi(DAMAGE_MODERATE_PSI, w.yieldKt, w.burst);
    const r = Math.max(radiusForPsi(AFFECTED_PSI, w.yieldKt, w.burst), radiusForFluence(AFFECTED_FLUENCE_CAL_CM2, w.yieldKt, w.burst), rFire);
    if (r > 0) {
      const box = circleBox(gz, r);
      for (const key of tilesInRadius(gz, r)) {
        const tile = await getTile(key);
        if (!tile) continue;
        forEachRowSpan(tile, box, (row, colLo, colHi) => {
          for (let col = colLo; col <= colHi; col++) {
            const idx = row * TILE_CELLS + col;
            const raw = tile.data[idx]!;
            if (raw === 0) continue;
            const d = haversineKm(cellCenter(tile, idx), gz);
            if (d > r) continue;
            const pop = raw * scale;
            const blk = store.block(key, row, col);
            const j = inBlock(row, col);
            apply(blk, j, pop, promptProbabilities(d, w.yieldKt, w.burst));
            imp.deaths += dDead;
            imp.injured += dInj;
            if (!blk.fire[j] && d <= rFire) {
              blk.fire[j] = 1;
              imp.firePop += pop;
            }
            // Building damage: each cell counts once, in the worst class any detonation gave it.
            const cls = d <= rSevere ? 2 : d <= rModerate ? 1 : 0;
            const prev = blk.dmg[j]!;
            if (cls > prev) {
              if (prev === 1) imp.moderatePop -= pop;
              if (cls === 2) imp.severePop += pop;
              else imp.moderatePop += pop;
              blk.dmg[j] = cls;
            }
            if (!blk.aff[j] && isAffected(d, w.yieldKt, w.burst)) {
              blk.aff[j] = 1;
              imp.affected += pop;
            }
          }
        });
      }
    }
    step();
  }

  // Fallout (surface bursts only), after all prompt effects; see the approximation note above.
  const sheltered = x.scenario.shelter === true;
  for (const k of surface) {
    const w = ws[k]!;
    const imp = impacts[k]!;
    const gz = w.to;
    const scale = scales[k]!;
    const bearing = windBearingDeg(gz[1], x.scenario.windOverrideDeg);
    const { box, reachKm } = plumeBox(gz, w.yieldKt, bearing);
    const byHourDead = new Float64Array(HOURS); // hourly deltas, accumulated in double precision
    const byHourInj = new Float64Array(HOURS);
    for (const key of tilesInRadius(gz, reachKm)) {
      const tile = await getTile(key);
      if (!tile) continue;
      forEachRowSpan(tile, box, (row, colLo, colHi) => {
        for (let col = colLo; col <= colHi; col++) {
          const idx = row * TILE_CELLS + col;
          const people = tile.data[idx]!;
          if (people === 0) continue;
          const pop = people * scale;
          const c = cellCenter(tile, idx);
          const raw = bandAt(c, gz, w.yieldKt, bearing);
          const band = raw !== null && sheltered ? FALLOUT_SHELTERED_BAND[raw] : raw;
          if (band === null) continue;
          const blk = store.block(key, row, col);
          const j = inBlock(row, col);
          apply(blk, j, pop, FALLOUT_BAND_PROB[band]);
          // Later deaths: the cell's highest share so far, applied to its survivors (overlapping plumes count once).
          const later = FALLOUT_LATER_DEATH[band];
          if (later > blk.later[j]!) {
            imp.falloutLaterDeaths += pop * (blk.u[j]! + blk.i[j]!) * (later - blk.later[j]!);
            blk.later[j] = later;
          }
          const h = Math.min(FALLOUT_HORIZON_H, Math.max(0, Math.ceil(arrivalHours(c, gz, bearing))));
          byHourDead[h] = byHourDead[h]! + dDead;
          byHourInj[h] = byHourInj[h]! + dInj;
          if (!blk.aff[j]) {
            blk.aff[j] = 1;
            imp.affected += pop;
          }
        }
      });
    }
    // Hourly deltas -> cumulative.
    let cumDead = 0;
    let cumInj = 0;
    for (let h = 0; h < HOURS; h++) {
      cumDead += byHourDead[h]!;
      cumInj += byHourInj[h]!;
      imp.falloutDeathsByHour[h] = cumDead;
      imp.falloutInjuredByHour[h] = cumInj;
    }
    step();
  }

  if (totalSteps === 0) onProgress?.(1);
  return { impacts };
}
