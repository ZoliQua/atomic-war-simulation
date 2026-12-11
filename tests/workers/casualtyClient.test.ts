import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CasualtyResult, ExpandedScenario } from '../../src/sim/types';
import { runCasualtiesInWorker, STALL_MS, type WorkerLike } from '../../src/workers/casualtyClient';

class FakeWorker implements WorkerLike {
  onmessage: WorkerLike['onmessage'] = null;
  onerror: WorkerLike['onerror'] = null;
  onmessageerror: WorkerLike['onmessageerror'] = null;
  posted: unknown[] = [];
  terminated = false;
  postMessage(m: unknown): void {
    this.posted.push(m);
  }
  terminate(): void {
    this.terminated = true;
  }
  emit(data: unknown): void {
    this.onmessage?.({ data } as MessageEvent);
  }
}

const x = { warheads: [{}, {}] } as unknown as ExpandedScenario;
const result = (n: number) => ({ impacts: Array.from({ length: n }, () => ({})) }) as unknown as CasualtyResult;

function start() {
  const w = new FakeWorker();
  const run = runCasualtiesInWorker(x, { createWorker: () => w });
  return { w, run };
}

describe('runCasualtiesInWorker', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('posts the run, forwards progress and resolves with the result', async () => {
    const { w, run } = start();
    const fs: number[] = [];
    run.onProgress((f) => fs.push(f));
    expect(w.posted).toEqual([{ type: 'run', id: 0, expanded: x }]);
    w.emit({ type: 'progress', f: 0.5 });
    w.emit({ type: 'done', result: result(2) });
    await expect(run.promise).resolves.toEqual(result(2));
    expect(fs).toEqual([0.5]);
    expect(w.terminated).toBe(true);
  });

  it('rejects (and terminates) on a message that cannot be deserialised', async () => {
    const { w, run } = start();
    w.onmessageerror?.({} as MessageEvent);
    await expect(run.promise).rejects.toThrow(/message error/);
    expect(w.terminated).toBe(true);
  });

  it('rejects on a worker error and on an error message', async () => {
    const a = start();
    a.w.onerror?.({ message: 'boom' } as ErrorEvent);
    await expect(a.run.promise).rejects.toThrow('boom');
    const b = start();
    b.w.emit({ type: 'error', message: 'tile fetch failed' });
    await expect(b.run.promise).rejects.toThrow('tile fetch failed');
  });

  it('rejects a result that does not cover every warhead', async () => {
    const { w, run } = start();
    w.emit({ type: 'done', result: result(1) });
    await expect(run.promise).rejects.toThrow(/impacts/);
  });

  it('rejects when the worker goes silent for STALL_MS, and any message resets the watchdog', async () => {
    const { w, run } = start();
    const settled = vi.fn();
    run.promise.catch(settled);
    vi.advanceTimersByTime(STALL_MS - 1);
    w.emit({ type: 'progress', f: 0.1 });
    vi.advanceTimersByTime(STALL_MS - 1);
    await Promise.resolve();
    expect(settled).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    await expect(run.promise).rejects.toThrow(/stalled/);
    expect(w.terminated).toBe(true);
  });

  it('cancel() rejects once and clears the watchdog', async () => {
    const { w, run } = start();
    run.cancel();
    await expect(run.promise).rejects.toThrow(/cancelled/);
    expect(w.terminated).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
});
