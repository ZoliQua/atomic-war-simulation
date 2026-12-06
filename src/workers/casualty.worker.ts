// Thin glue: runs computeCasualties off the main thread. Logic lives in src/sim/casualtyEngine.ts.
import { fetchTileProvider, type PopTileProvider } from '../data/population';
import { computeCasualties } from '../sim/casualtyEngine';
import type { CasualtyRequest, CasualtyResponse } from './protocol';

interface WorkerScope {
  onmessage: ((e: MessageEvent<CasualtyRequest>) => void) | null;
  postMessage(msg: CasualtyResponse, options?: StructuredSerializeOptions): void;
}
const scope = self as unknown as WorkerScope;

let provider: Promise<PopTileProvider> | null = null;

scope.onmessage = async (e) => {
  if (e.data.type !== 'run') return;
  try {
    provider ??= fetchTileProvider(`${import.meta.env.BASE_URL}data/pop/`);
    const result = await computeCasualties(e.data.expanded, await provider, (f) => scope.postMessage({ type: 'progress', f }));
    const buffers = new Set<ArrayBuffer>();
    for (const i of result.impacts) {
      buffers.add(i.falloutDeathsByHour.buffer as ArrayBuffer);
      buffers.add(i.falloutInjuredByHour.buffer as ArrayBuffer);
    }
    scope.postMessage({ type: 'done', result }, { transfer: [...buffers] });
  } catch (err) {
    provider = null; // allow a retry to reload the index
    scope.postMessage({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
