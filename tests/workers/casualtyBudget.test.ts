import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { getCrisis } from '../../src/decision/crises';
import { playGame } from '../../src/decision/game';
import type { Decision } from '../../src/decision/types';
import { TILE_CELLS, type PopTile, type PopTileProvider } from '../../src/data/population';
import { computeCasualties } from '../../src/sim/casualtyEngine';
import { expandScenario } from '../../src/sim/expand';

// Budget check (needs `npm run data`): AWS_BENCH=1 npx vitest run tests/workers/casualtyBudget.test.ts --silent=false
// A persistent session recomputes after every decision; the warm run (tile cache filled) must stay within 3 s.
const dir = new URL('../../public/data/pop/', import.meta.url);

function nodeProvider(): PopTileProvider {
  const known = new Set((JSON.parse(readFileSync(new URL('index.json', dir), 'utf8')) as { tiles: string[] }).tiles);
  return {
    has: (k) => known.has(k),
    get: async (key) => {
      if (!known.has(key)) return null;
      const buf = gunzipSync(readFileSync(new URL(`${key}.bin.gz`, dir)));
      const [latIdx, lonIdx] = key.split('_').map(Number) as [number, number];
      const data = new Uint32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
      if (data.length !== TILE_CELLS * TILE_CELLS) throw new Error('bad tile');
      return { latIdx, lonIdx, data } satisfies PopTile;
    },
  };
}

describe('casualty budget', () => {
  it.skipIf(!process.env.AWS_BENCH)('NATO-Russia, both sides at full strike: warm recompute <= 3000 ms', async () => {
    const crisis = getCrisis('nato-russia')!;
    const decisions: Decision[] = [];
    let run = playGame(crisis, 'usa', decisions);
    while (run.pending) {
      decisions.push({ level: run.pending.levels.includes(5) ? 5 : 1 });
      run = playGame(crisis, 'usa', decisions);
    }
    const x = expandScenario(run.scenario);
    const provider = nodeProvider();
    const cache = new Map<string, PopTile | null>();
    const time = async () => {
      const t0 = performance.now();
      await computeCasualties(x, provider, undefined, cache);
      return performance.now() - t0;
    };
    const cold = await time();
    const warm = await time();
    console.log(`budget: ${x.warheads.length} warheads, ${decisions.length} decisions, cold ${cold.toFixed(0)} ms, warm ${warm.toFixed(0)} ms, ${cache.size} tiles`);
    expect(warm).toBeLessThanOrEqual(3000);
  }, 600_000);
});
