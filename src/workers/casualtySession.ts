import type { CasualtyResult, ExpandedScenario, Warhead } from '../sim/types';
import { STALL_MS, type WorkerLike } from './casualtyClient';
import type { CasualtyRequest, CasualtyResponse } from './protocol';

export interface CasualtySession {
  /** Rejects with `Error('superseded')` when a newer `compute` starts before this one finishes. */
  compute(x: ExpandedScenario, onProgress?: (f: number) => void): Promise<CasualtyResult>;
  /** Deaths and injured (prompt + 48 h fallout) of one warhead on its own. */
  estimate(w: Warhead): Promise<{ deaths: number; injured: number }>;
  /** Terminates the worker and rejects everything pending. */
  dispose(): void;
}

const createCasualtyWorker = (): WorkerLike =>
  new Worker(new URL('./casualty.worker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerLike;

interface Pending {
  kind: 'run' | 'estimate';
  count: number; // warheads expected in a run result
  onProgress?: (f: number) => void;
  watchdog: ReturnType<typeof setTimeout> | undefined;
  resolve(v: never): void;
  reject(e: Error): void;
}

/**
 * One long-lived casualty worker (it keeps its decoded population tiles between requests). Every request has an id;
 * messages for settled or superseded ids are ignored. `STALL_MS` of silence rejects only the request concerned.
 */
export function createCasualtySession(opts: { createWorker?: () => WorkerLike } = {}): CasualtySession {
  const worker = (opts.createWorker ?? createCasualtyWorker)();
  const pending = new Map<number, Pending>();
  let nextId = 1;
  let runId = 0; // the one live compute, if any
  let disposed = false;

  const settle = (id: number, how: (p: Pending) => void): void => {
    const p = pending.get(id);
    if (!p) return;
    pending.delete(id);
    clearTimeout(p.watchdog);
    if (id === runId) runId = 0;
    how(p);
  };
  const fail = (id: number, error: Error): void => settle(id, (p) => p.reject(error));
  const arm = (id: number): void => {
    const p = pending.get(id);
    if (!p) return;
    clearTimeout(p.watchdog);
    p.watchdog = setTimeout(() => fail(id, new Error('casualty worker stalled')), STALL_MS);
  };
  const failAll = (error: Error): void => {
    for (const id of [...pending.keys()]) fail(id, error);
  };

  worker.onmessage = (e: MessageEvent<CasualtyResponse>) => {
    const m = e.data;
    const p = pending.get(m.id);
    if (!p) return;
    if (m.type === 'progress') {
      arm(m.id);
      p.onProgress?.(m.f);
    } else if (m.type === 'error') fail(m.id, new Error(m.message));
    else if (m.type === 'estimate') settle(m.id, (q) => q.resolve({ deaths: m.deaths, injured: m.injured } as never));
    else if (m.result.impacts.length !== p.count) fail(m.id, new Error(`casualty result has ${m.result.impacts.length} impacts for ${p.count} warheads`));
    else settle(m.id, (q) => q.resolve(m.result as never));
  };
  worker.onerror = (e) => failAll(new Error(e.message || 'casualty worker failed'));
  worker.onmessageerror = () => failAll(new Error('casualty worker message error'));

  const request = <T>(kind: Pending['kind'], count: number, build: (id: number) => CasualtyRequest, onProgress?: (f: number) => void): Promise<T> => {
    if (disposed) return Promise.reject(new Error('casualty session disposed'));
    const id = nextId++;
    if (kind === 'run') {
      if (runId) fail(runId, new Error('superseded'));
      runId = id;
    }
    return new Promise<T>((resolve, reject) => {
      pending.set(id, { kind, count, onProgress, watchdog: undefined, resolve: resolve as (v: never) => void, reject });
      arm(id);
      worker.postMessage(build(id));
    });
  };

  return {
    compute: (x, onProgress) => request<CasualtyResult>('run', x.warheads.length, (id) => ({ type: 'run', id, expanded: x }), onProgress),
    estimate: (w) => request<{ deaths: number; injured: number }>('estimate', 1, (id) => ({ type: 'estimate', id, warhead: w })),
    dispose: () => {
      if (disposed) return;
      failAll(new Error('casualty session disposed'));
      disposed = true;
      worker.terminate();
    },
  };
}
