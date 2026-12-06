// Downloads and unzips the GHSL GHS-POP 2025 30 arc-second WGS84 raster into data-raw/ghsl/.
import { existsSync } from 'node:fs';
import { mkdir, readdir } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join } from 'node:path';
import { downloadFile } from './lib/download.mjs';

const run = promisify(execFile);

export const GHSL_NAME = 'GHS_POP_E2025_GLOBE_R2023A_4326_30ss_V1_0';
export const GHSL_URL =
  'https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_POP_GLOBE_R2023A/GHS_POP_E2025_GLOBE_R2023A_4326_30ss/V1-0/' +
  `${GHSL_NAME}.zip`;
export const GHSL_DIR = 'data-raw/ghsl';
export const GHSL_ZIP = join(GHSL_DIR, `${GHSL_NAME}.zip`);
export const GHSL_TIF = join(GHSL_DIR, `${GHSL_NAME}.tif`);

export async function fetchPopulation() {
  await mkdir(GHSL_DIR, { recursive: true });
  if (existsSync(GHSL_TIF)) {
    console.log('skip GHSL raster (present)');
    return GHSL_TIF;
  }
  if (!existsSync(GHSL_ZIP)) {
    console.log(`download ${GHSL_URL}`);
    await downloadFile(GHSL_URL, GHSL_ZIP, { progress: true });
  } else {
    console.log('skip GHSL zip download (present)');
  }
  console.log('unzip GHSL raster');
  try {
    await run('unzip', ['-o', GHSL_ZIP, '*.tif', '-d', GHSL_DIR], { maxBuffer: 1 << 24 });
  } catch (err) {
    throw new Error(`unzip failed (is the system \`unzip\` installed?): ${err.stderr || err.message}`, { cause: err });
  }
  if (!existsSync(GHSL_TIF)) {
    throw new Error(`expected ${GHSL_TIF} after unzip; found: ${(await readdir(GHSL_DIR)).join(', ')}`);
  }
  return GHSL_TIF;
}
