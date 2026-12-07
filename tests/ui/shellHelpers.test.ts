// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { utcClock } from '../../src/ui/topBar';
import { eventDensity, isNextEventKey, seekTarget } from '../../src/ui/timelineBar';

describe('utcClock', () => {
  it('formats epoch milliseconds as HH:MM:SS in UTC', () => {
    expect(utcClock(Date.UTC(2030, 0, 1, 3, 41, 7))).toBe('03:41:07');
    expect(utcClock(Date.UTC(2030, 0, 1, 23, 59, 59, 999))).toBe('23:59:59');
    expect(utcClock(Date.UTC(2030, 0, 2, 0, 0, 0))).toBe('00:00:00');
  });
});

describe('eventDensity', () => {
  it('bins detonation times over the duration and normalises to the busiest bin', () => {
    const d = eventDensity([0, 5, 9, 10, 95, 100], 100, 10);
    expect(d.length).toBe(10);
    expect(Array.from(d)).toEqual([1, 1 / 3, 0, 0, 0, 0, 0, 0, 0, 2 / 3]);
    expect(d).toBeInstanceOf(Float64Array);
  });
  it('is all zeros without detonations or duration', () => {
    expect(Array.from(eventDensity([], 100, 4))).toEqual([0, 0, 0, 0]);
    expect(Array.from(eventDensity([1, 2], 0, 2))).toEqual([0, 0]);
  });
});

describe('seekTarget', () => {
  it('steps one sim minute, ten with Shift, clamped to the timeline', () => {
    expect(seekTarget(300, 'ArrowRight', false, 3600)).toBe(360);
    expect(seekTarget(300, 'ArrowLeft', false, 3600)).toBe(240);
    expect(seekTarget(300, 'ArrowRight', true, 3600)).toBe(900);
    expect(seekTarget(300, 'ArrowLeft', true, 3600)).toBe(0);
    expect(seekTarget(3500, 'ArrowRight', true, 3600)).toBe(3600);
    expect(seekTarget(300, 'KeyA', false, 3600)).toBeNull();
  });
});

describe('isNextEventKey', () => {
  it('accepts N in either case only', () => {
    expect(isNextEventKey('n')).toBe(true);
    expect(isNextEventKey('N')).toBe(true);
    expect(isNextEventKey('m')).toBe(false);
    expect(isNextEventKey('ArrowRight')).toBe(false);
  });
});
