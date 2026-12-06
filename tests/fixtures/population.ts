import { cellIndex, TILE_CELLS, type PopTile } from '../../src/data/population';

/** An all-zero tile with `value` people in the cell containing (lng, lat). Later tasks may extend this. */
export function tileWithOne(latIdx: number, lonIdx: number, lng: number, lat: number, value: number): PopTile {
  const tile: PopTile = { latIdx, lonIdx, data: new Uint32Array(TILE_CELLS * TILE_CELLS) };
  tile.data[cellIndex(tile, lng, lat)] = value;
  return tile;
}
