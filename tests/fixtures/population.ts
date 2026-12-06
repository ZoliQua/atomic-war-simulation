import { cellCenter, cellIndex, tileKey, tileKeyFor, tilesInRadius, TILE_CELLS, TILE_DEG, type PopTile } from '../../src/data/population';
import { haversineKm, type LngLat } from '../../src/sim/geo';

/** An all-zero tile with `value` people in the cell containing (lng, lat). Later tasks may extend this. */
export function tileWithOne(latIdx: number, lonIdx: number, lng: number, lat: number, value: number): PopTile {
  const tile: PopTile = { latIdx, lonIdx, data: new Uint32Array(TILE_CELLS * TILE_CELLS) };
  tile.data[cellIndex(tile, lng, lat)] = value;
  return tile;
}

function emptyTile(key: string): PopTile {
  const [latIdx, lonIdx] = key.split('_').map(Number) as [number, number];
  return { latIdx, lonIdx, data: new Uint32Array(TILE_CELLS * TILE_CELLS) };
}

/**
 * A round city: every cell whose centre is within `radiusKm` of (lng, lat) holds `perCell` people
 * (truncated to an integer by Uint32Array). `tile` is the tile containing the centre; `tiles` all non-empty tiles.
 */
export function uniformCityTile(
  lng: number,
  lat: number,
  perCell: number,
  radiusKm: number,
): { tile: PopTile; tiles: PopTile[]; population: number } {
  const center: LngLat = [lng, lat];
  const tiles: PopTile[] = [];
  let population = 0;
  for (const key of tilesInRadius(center, radiusKm)) {
    const t = emptyTile(key);
    let n = 0;
    for (let idx = 0; idx < t.data.length; idx++) {
      if (haversineKm(cellCenter(t, idx), center) <= radiusKm) {
        t.data[idx] = perCell;
        population += t.data[idx]!;
        n++;
      }
    }
    if (n > 0) tiles.push(t);
  }
  const k = tileKeyFor(lng, lat);
  const tile = tiles.find((t) => tileKey(t.latIdx, t.lonIdx) === k)!;
  return { tile, tiles, population };
}

/** A populated band `halfWidthDeg` of latitude either side of `lat`, from `lng` eastwards over `lengthDeg` of longitude. */
export function denseStrip(lng: number, lat: number, perCell = 1000, lengthDeg = 6, halfWidthDeg = 0.25): PopTile[] {
  const tiles = new Map<string, PopTile>();
  for (let x = lng; x < lng + lengthDeg + TILE_DEG; x += TILE_DEG) {
    for (const y of [lat - halfWidthDeg, lat + halfWidthDeg]) {
      const key = tileKeyFor(Math.min(x, lng + lengthDeg), y);
      if (!tiles.has(key)) tiles.set(key, emptyTile(key));
    }
  }
  for (const t of tiles.values()) {
    for (let idx = 0; idx < t.data.length; idx++) {
      const [cx, cy] = cellCenter(t, idx);
      if (cx >= lng && cx <= lng + lengthDeg && Math.abs(cy - lat) <= halfWidthDeg) t.data[idx] = perCell;
    }
  }
  return [...tiles.values()];
}
