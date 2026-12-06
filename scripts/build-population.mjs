// Slices the GHSL raster into 5x5 degree Uint32 tiles (600x600 cells, gzip) plus a density preview PNG.
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { fromFile } from 'geotiff';
import { PNG } from 'pngjs';
import { GHSL_NAME } from './fetch-population.mjs';

const OUT = 'public/data/pop';
const CELL_DEG = 1 / 120;
const TILE_DEG = 5;
const N = 600; // cells per tile side
const LAT_TILES = 36;
const LON_TILES = 72;
const PREVIEW_W = 7200; // 1 pixel = 6x6 cells
const PREVIEW_H = 3600;
const BLOCK = 6;
const SOURCE =
  `GHSL GHS-POP R2023A, epoch 2025, 30 arc-second WGS84 (EPSG:4326), ${GHSL_NAME}; ` +
  'European Commission JRC, CC BY 4.0';

export async function buildPopulation(tifPath) {
  const tiff = await fromFile(tifPath);
  const image = await tiff.getImage();
  const width = image.getWidth();
  const height = image.getHeight();
  const [ox, oy] = image.getOrigin();
  const [rx, ry] = image.getResolution();
  const gdalNodata = image.getGDALNoData();
  console.log(`raster ${width}x${height}, origin [${ox}, ${oy}], pixel [${rx}, ${ry}], nodata ${gdalNodata}`);

  // Pixel size must be exactly one cell, and the raster must sit on the global 1/120 degree grid.
  if (Math.abs(rx - CELL_DEG) > 1e-9 || Math.abs(Math.abs(ry) - CELL_DEG) > 1e-9) {
    throw new Error(`unexpected pixel size ${rx} x ${ry}, expected ${CELL_DEG}`);
  }
  // Offset (in pixels) of the global grid corner (lon -180, lat 90) relative to the raster's top-left pixel.
  const colShift = (ox + 180) / CELL_DEG;
  const rowShift = (90 - oy) / CELL_DEG;
  // GHSL's 4326 extent is offset by about 0.05 pixel (~50 m) from the integer grid; snap to the nearest cell,
  // and fail on anything larger than 0.1 pixel.
  if (Math.abs(colShift - Math.round(colShift)) > 0.1 || Math.abs(rowShift - Math.round(rowShift)) > 0.1) {
    throw new Error(`raster is not aligned with the 1/120 degree global grid (shift ${colShift}, ${rowShift})`);
  }
  // Raster pixel (c, r) is global cell (c + gCol0, r + gRow0).
  const gCol0 = Math.round(colShift);
  const gRow0 = Math.round(rowShift);
  console.log(`global cell of raster pixel (0,0): col ${gCol0}, row ${gRow0} (lon ${ox}, lat ${oy})`);

  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });

  const preview = new Float64Array(PREVIEW_W * PREVIEW_H);
  const tiles = [];
  let total = 0;

  for (let latIdx = 0; latIdx < LAT_TILES; latIdx++) {
    for (let lonIdx = 0; lonIdx < LON_TILES; lonIdx++) {
      // Global grid cell range of this tile (row 0 = north pole edge).
      const gc0 = lonIdx * N;
      const gr0 = (LAT_TILES - 1 - latIdx) * N;
      // Intersection with the raster, in raster pixels.
      const x0 = Math.max(0, gc0 - gCol0);
      const x1 = Math.min(width, gc0 + N - gCol0);
      const y0 = Math.max(0, gr0 - gRow0);
      const y1 = Math.min(height, gr0 + N - gRow0);
      if (x0 >= x1 || y0 >= y1) continue;

      const [raster] = await image.readRasters({ window: [x0, y0, x1, y1], samples: [0], interleave: false });
      const w = x1 - x0;
      const data = new Uint32Array(N * N);
      let sum = 0;
      for (let y = 0; y < y1 - y0; y++) {
        const tRow = y0 + y + gRow0 - gr0;
        for (let x = 0; x < w; x++) {
          const v = raster[y * w + x];
          if (!(v > 0) || (gdalNodata !== null && v === gdalNodata)) continue; // nodata / negative / NaN -> 0
          const n = Math.round(v);
          if (n <= 0) continue;
          const tCol = x0 + x + gCol0 - gc0;
          data[tRow * N + tCol] = n;
          sum += n;
          preview[Math.floor((gr0 + tRow) / BLOCK) * PREVIEW_W + Math.floor((gc0 + tCol) / BLOCK)] += n;
        }
      }
      if (sum === 0) continue;
      const key = `${latIdx}_${lonIdx}`;
      await writeFile(join(OUT, `${key}.bin.gz`), gzipSync(Buffer.from(data.buffer), { level: 9 }));
      tiles.push(key);
      total += sum;
    }
    process.stdout.write(`\rtile rows ${latIdx + 1}/${LAT_TILES}, ${tiles.length} tiles`);
  }
  process.stdout.write('\n');

  await writeDensityPng(preview);
  await writeFile(
    join(OUT, 'index.json'),
    JSON.stringify({ cellDeg: CELL_DEG, tileDeg: TILE_DEG, tiles, total, source: SOURCE }),
  );
  console.log(`population: ${tiles.length} tiles, world total ${total.toLocaleString('en-US')}`);
  return { tiles: tiles.length, total };
}

async function writeDensityPng(preview) {
  // Cyan, alpha = log10(1 + people per pixel) scaled so ~1e6 people per pixel is opaque; empty stays transparent.
  const png = new PNG({ width: PREVIEW_W, height: PREVIEW_H });
  const scale = 255 / 6;
  for (let i = 0; i < preview.length; i++) {
    const v = preview[i];
    const o = i * 4;
    png.data[o] = 90;
    png.data[o + 1] = 220;
    png.data[o + 2] = 255;
    png.data[o + 3] = v > 0 ? Math.min(255, Math.max(1, Math.round(Math.log10(1 + v) * scale))) : 0;
  }
  await writeFile(join(OUT, 'density.png'), PNG.sync.write(png));
}
