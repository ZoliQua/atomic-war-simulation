import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CasualtyResult, ExpandedScenario, Warhead } from '../../src/sim/types';
import { STALL_MS, type WorkerLike } from '../../src/workers/casualtyClient';
import { createCasualtySession } from '../../src/workers/casualtySession';

class FakeWorker implements WorkerLike {
  onmessage: WorkerLike['onmessage'] = null;
  onerror: WorkerLike['onerror'] = null;
  onmessageerror: WorkerLike['onmessageerror'] = null;
  posted: Array<Record<string, unknown>> = [];
  terminated = false;
  postMessage(m: unknown): void {
    this.posted.push(m as Record<string, unknown>);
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
const warhead = { id: 'w' } as unknown as Warhead;

function setup() {
  const w = new FakeWorker();
  let created = 0;
  const session = createCasualtySession({ createWorker: () => (created++, w) });
  return { w, session, created: () => created };
}

describe('createCasualtySession', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('keeps one worker, posts ids, forwards progress and resolves compute', async () => {
    const { w, session, created } = setup();
    const fs: number[] = [];
    const p1 = session.compute(x, (f) => fs.push(f));
    const id1 = w.posted[0]!.id as number;
    expect(w.posted[0]).toMatchObject({ type: 'run', expanded: x });
    w.emit({ type: 'progress', id: id1, f: 0.5 });
    w.emit({ type: 'done', id: id1, result: result(2) });
    await expect(p1).resolves.toEqual(result(2));
    expect(fs).toEqual([0.5]);
    const p2 = session.compute(x);
    w.emit({ type: 'done', id: w.posted[1]!.id, result: result(2) });
    await p2;
    expect(created()).toBe(1);
    expect(w.terminated).toBe(false);
    expect(w.posted[1]!.id).not.toBe(id1);
  });

  it('a new compute rejects the earlier one as superseded and ignores its late messages', async () => {
    const { w, session } = setup();
    const fs: number[] = [];
    const p1 = session.compute(x, (f) => fs.push(f));
    const p2 = session.compute(x);
    await expect(p1).rejects.toThrow('superseded');
    const [id1, id2] = [w.posted[0]!.id, w.posted[1]!.id];
    w.emit({ type: 'progress', id: id1, f: 0.9 });
    w.emit({ type: 'done', id: id1, result: result(2) });
    expect(fs).toEqual([]);
    let done = false;
    void p2.then(() => (done = true));
    await Promise.resolve();
    expect(done).toBe(false);
    w.emit({ type: 'done', id: id2, result: result(2) });
    await expect(p2).resolves.toEqual(result(2));
  });

  it('estimate resolves with its own id while a compute is pending', async () => {
    const { w, session } = setup();
    const c = session.compute(x);
    const e = session.estimate(warhead);
    expect(w.posted[1]).toMatchObject({ type: 'estimate', warhead });
    w.emit({ type: 'estimate', id: w.posted[1]!.id, deaths: 12, injured: 3 });
    await expect(e).resolves.toEqual({ deaths: 12, injured: 3 });
    w.emit({ type: 'done', id: w.posted[0]!.id, result: result(2) });
    await expect(c).resolves.toEqual(result(2));
  });

  it('a stall rejects only that request', async () => {
    const { w, session } = setup();
    const c = session.compute(x);
    c.catch(() => {});
    vi.advanceTimersByTime(STALL_MS / 2);
    const e = session.estimate(warhead);
    vi.advanceTimersByTime(STALL_MS / 2);
    await expect(c).rejects.toThrow(/stalled/);
    w.emit({ type: 'estimate', id: w.posted[1]!.id, deaths: 1, injured: 2 });
    await expect(e).resolves.toEqual({ deaths: 1, injured: 2 });
    expect(w.terminated).toBe(false);
  });

  it('rejects a result that does not cover every warhead, and error messages reject by id', async () => {
    const { w, session } = setup();
    const c = session.compute(x);
    w.emit({ type: 'done', id: w.posted[0]!.id, result: result(1) });
    await expect(c).rejects.toThrow(/impacts/);
    const e = session.estimate(warhead);
    w.emit({ type: 'error', id: w.posted[1]!.id, message: 'tile fetch failed' });
    await expect(e).rejects.toThrow('tile fetch failed');
  });

  it('dispose rejects all pending requests and terminates the worker', async () => {
    const { w, session } = setup();
    const c = session.compute(x);
    const e = session.estimate(warhead);
    session.dispose();
    await expect(c).rejects.toThrow(/dispose/);
    await expect(e).rejects.toThrow(/dispose/);
    expect(w.terminated).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    await expect(session.estimate(warhead)).rejects.toThrow(/dispose/);
  });

  it('a worker error rejects every pending request', async () => {
    const { w, session } = setup();
    const c = session.compute(x);
    const e = session.estimate(warhead);
    w.onerror?.({ message: 'boom' } as ErrorEvent);
    await expect(c).rejects.toThrow('boom');
    await expect(e).rejects.toThrow('boom');
  });
});
