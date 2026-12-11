import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCountdown, loadNoLimit, saveNoLimit, NO_LIMIT_KEY } from '../../src/ui/countdown';

function fakeDoc() {
  let hidden = false;
  const ls = new Set<EventListenerOrEventListenerObject>();
  return {
    get hidden() {
      return hidden;
    },
    setHidden(h: boolean) {
      hidden = h;
      ls.forEach((f) => (typeof f === 'function' ? f(new Event('visibilitychange')) : f.handleEvent(new Event('visibilitychange'))));
    },
    addEventListener: (_t: string, f: EventListenerOrEventListenerObject) => void ls.add(f),
    removeEventListener: (_t: string, f: EventListenerOrEventListenerObject) => void ls.delete(f),
  };
}

describe('countdown', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('ticks 2,1,0 then expires once', () => {
    const c = createCountdown({ now: () => Date.now(), doc: fakeDoc() });
    const ticks: number[] = [];
    const expire = vi.fn();
    c.onTick((r) => ticks.push(r));
    c.onExpire(expire);
    c.start(3);
    expect(c.remaining).toBe(3);
    vi.advanceTimersByTime(3000);
    expect(ticks).toEqual([2, 1, 0]);
    expect(expire).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10000);
    expect(expire).toHaveBeenCalledTimes(1);
    expect(ticks).toEqual([2, 1, 0]);
  });

  it('freezes while the document is hidden', () => {
    const doc = fakeDoc();
    const c = createCountdown({ now: () => Date.now(), doc });
    const ticks: number[] = [];
    c.onTick((r) => ticks.push(r));
    c.start(5);
    vi.advanceTimersByTime(2500);
    expect(c.remaining).toBe(3);
    doc.setHidden(true);
    vi.advanceTimersByTime(10000);
    expect(c.remaining).toBe(3);
    expect(ticks).toEqual([4, 3]);
    doc.setHidden(false);
    vi.advanceTimersByTime(500);
    expect(ticks).toEqual([4, 3, 2]);
    vi.advanceTimersByTime(2000);
    expect(ticks).toEqual([4, 3, 2, 1, 0]);
  });

  it('cancel prevents expiry', () => {
    const c = createCountdown({ now: () => Date.now(), doc: fakeDoc() });
    const expire = vi.fn();
    c.onExpire(expire);
    c.start(2);
    vi.advanceTimersByTime(1000);
    c.cancel();
    vi.advanceTimersByTime(5000);
    expect(expire).not.toHaveBeenCalled();
  });

  it('pause and resume', () => {
    const c = createCountdown({ now: () => Date.now(), doc: fakeDoc() });
    const expire = vi.fn();
    c.onExpire(expire);
    c.start(3);
    vi.advanceTimersByTime(1000);
    c.pause();
    vi.advanceTimersByTime(10000);
    expect(c.remaining).toBe(2);
    expect(expire).not.toHaveBeenCalled();
    c.resume();
    vi.advanceTimersByTime(2000);
    expect(expire).toHaveBeenCalledTimes(1);
  });

  it('unsubscribe stops callbacks', () => {
    const c = createCountdown({ now: () => Date.now(), doc: fakeDoc() });
    const tick = vi.fn();
    c.onTick(tick)();
    c.start(2);
    vi.advanceTimersByTime(2000);
    expect(tick).not.toHaveBeenCalled();
  });

  it('starts paused if hidden at start', () => {
    const doc = fakeDoc();
    doc.setHidden(true);
    const c = createCountdown({ now: () => Date.now(), doc });
    c.start(2);
    vi.advanceTimersByTime(5000);
    expect(c.remaining).toBe(2);
    doc.setHidden(false);
    vi.advanceTimersByTime(2000);
    expect(c.remaining).toBe(0);
  });
});

describe('no-limit flag', () => {
  it('round-trips', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
    expect(NO_LIMIT_KEY).toBe('aws.noTimeLimit');
    expect(loadNoLimit()).toBe(false);
    saveNoLimit(true);
    expect(loadNoLimit()).toBe(true);
    saveNoLimit(false);
    expect(loadNoLimit()).toBe(false);
    vi.unstubAllGlobals();
  });

  it('survives unavailable storage', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('x');
      },
      setItem: () => {
        throw new Error('x');
      },
    });
    expect(loadNoLimit()).toBe(false);
    expect(() => saveNoLimit(true)).not.toThrow();
    vi.unstubAllGlobals();
  });
});
