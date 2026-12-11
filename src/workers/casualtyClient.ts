import type { CasualtyResult, ExpandedScenario } from '../sim/types';
import type { CasualtyRequest, CasualtyResponse } from './protocol';

export interface CasualtyRun {
  promise: Promise<CasualtyResult>;
  onProgress(cb: (f: number) => void): void;
  cancel(): void;
}

/** The part of `Worker` the client uses (a fake in tests). */
export interface WorkerLike {
  onmessage: ((e: MessageEvent) => void) | null;
  onerror: ((e: ErrorEvent) => void) | null;
  onmessageerror: ((e: MessageEvent) => void) | null;
  postMessage(m: unknown): void;
  terminate(): void;
}

/**
 * Longest silence (no progress, result or error) before the run is abandoned as stalled, e.g. a population tile
 * fetch that never completes. Progress arrives at least once per percent, normally well under a second apart.
 */
export const STALL_MS = 90_000;

const createCasualtyWorker = (): WorkerLike =>
  new Worker(new URL('./casualty.worker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerLike;

/**
 * Computes casualties for `x` in a dedicated Web Worker (one worker per run, terminated when finished). The promise
 * always settles: on a result, a worker error, an undeserialisable message, a stall of `STALL_MS`, or `cancel()`.
 */
export function runCasualtiesInWorker(
  x: ExpandedScenario,
  opts: { createWorker?: () => WorkerLike } = {},
): CasualtyRun {
  const worker = (opts.createWorker ?? createCasualtyWorker)();
  const listeners: Array<(f: number) => void> = [];
  let settled = false;
  let watchdog: ReturnType<typeof setTimeout> | undefined;
  let resolveRun: (r: CasualtyResult) => void = () => {};
  let rejectRun: (e: Error) => void = () => {};
  const promise = new Promise<CasualtyResult>((resolve, reject) => {
    resolveRun = resolve;
    rejectRun = reject;
  });

  /** Settles the run once: stops the watchdog and the worker. */
  const finish = (outcome: { result: CasualtyResult } | { error: Error }): void => {
    if (settled) return;
    settled = true;
    clearTimeout(watchdog);
    worker.terminate();
    if ('result' in outcome) resolveRun(outcome.result);
    else rejectRun(outcome.error);
  };
  const arm = (): void => {
    clearTimeout(watchdog);
    watchdog = setTimeout(() => finish({ error: new Error('casualty worker stalled') }), STALL_MS);
  };

  worker.onmessage = (e: MessageEvent<CasualtyResponse>) => {
    if (settled) return;
    const m = e.data;
    if (m.type === 'progress') {
      arm();
      for (const cb of listeners) cb(m.f);
      return;
    }
    if (m.type === 'estimate') return;
    if (m.type === 'error') return finish({ error: new Error(m.message) });
    if (m.result.impacts.length !== x.warheads.length) {
      return finish({ error: new Error(`casualty result has ${m.result.impacts.length} impacts for ${x.warheads.length} warheads`) });
    }
    finish({ result: m.result });
  };
  worker.onerror = (e) => finish({ error: new Error(e.message || 'casualty worker failed') });
  worker.onmessageerror = () => finish({ error: new Error('casualty worker message error') });

  arm();
  worker.postMessage({ type: 'run', id: 0, expanded: x } satisfies CasualtyRequest);
  return {
    promise,
    onProgress: (cb) => {
      listeners.push(cb);
    },
    cancel: () => finish({ error: new Error('casualty run cancelled') }),
  };
}
