import type { CasualtyResult, ExpandedScenario } from '../sim/types';
import type { CasualtyRequest, CasualtyResponse } from './protocol';

export interface CasualtyRun {
  promise: Promise<CasualtyResult>;
  onProgress(cb: (f: number) => void): void;
  cancel(): void;
}

/** Computes casualties for `x` in a dedicated Web Worker (one worker per run, terminated when finished). */
export function runCasualtiesInWorker(x: ExpandedScenario): CasualtyRun {
  const worker = new Worker(new URL('./casualty.worker.ts', import.meta.url), { type: 'module' });
  const listeners: Array<(f: number) => void> = [];
  let settled = false;
  let rejectRun: (e: Error) => void = () => {};
  const promise = new Promise<CasualtyResult>((resolve, reject) => {
    rejectRun = reject;
    worker.onmessage = (e: MessageEvent<CasualtyResponse>) => {
      const m = e.data;
      if (m.type === 'progress') {
        for (const cb of listeners) cb(m.f);
        return;
      }
      settled = true;
      worker.terminate();
      if (m.type === 'done') resolve(m.result);
      else reject(new Error(m.message));
    };
    worker.onerror = (e) => {
      settled = true;
      worker.terminate();
      reject(new Error(e.message || 'casualty worker failed'));
    };
  });
  worker.postMessage({ type: 'run', expanded: x } satisfies CasualtyRequest);
  return {
    promise,
    onProgress: (cb) => {
      listeners.push(cb);
    },
    cancel: () => {
      if (settled) return;
      settled = true;
      worker.terminate();
      rejectRun(new Error('casualty run cancelled'));
    },
  };
}
