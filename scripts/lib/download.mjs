// Shared download helper: streams to `<dest>.part`, then renames atomically.
import { createWriteStream } from 'node:fs';
import { rename, rm } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { basename } from 'node:path';

/** Downloads `url` to `dest`. Progress (when the size is known) is printed about every 5%. */
export async function downloadFile(url, dest, { progress = false } = {}) {
  const name = basename(dest);
  let res;
  try {
    res = await fetch(url);
  } catch (err) {
    throw new Error(`${name}: network error fetching ${url}: ${err.cause?.message ?? err.message}`, { cause: err });
  }
  if (!res.ok || !res.body) throw new Error(`${name}: HTTP ${res.status} for ${url}`);
  const total = Number(res.headers.get('content-length')) || 0;
  const part = `${dest}.part`;
  let received = 0;
  let nextMark = 5;
  const body = Readable.fromWeb(res.body);
  if (progress && total) {
    body.on('data', (chunk) => {
      received += chunk.length;
      const pct = (received / total) * 100;
      if (pct >= nextMark) {
        console.log(`  ${name}: ${Math.floor(pct)}% (${(received / 1e6).toFixed(0)} / ${(total / 1e6).toFixed(0)} MB)`);
        nextMark = Math.floor(pct / 5) * 5 + 5;
      }
    });
  }
  try {
    await pipeline(body, createWriteStream(part));
  } catch (err) {
    await rm(part, { force: true });
    throw new Error(`${name}: download interrupted: ${err.cause?.message ?? err.message}`, { cause: err });
  }
  await rename(part, dest);
}
