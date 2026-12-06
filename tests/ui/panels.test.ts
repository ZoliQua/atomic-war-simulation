// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import type { City } from '../../src/data/basemap';
import { setLocale } from '../../src/i18n';
import type { LogEntry, Warhead } from '../../src/sim/types';
import { pickDetonation } from '../../src/ui/detailPopup';
import { logPlan } from '../../src/ui/eventLog';
import { placeName } from '../../src/ui/placeName';
import { Easer } from '../../src/ui/statsPanel';
import { spaceActivatesTarget } from '../../src/ui/timelineBar';

const city = (en: string, de: string, hu: string, lng: number, lat: number): City => ({ n: { en, de, hu }, lng, lat, pop: 1e6, rank: 8 });
const cities = [city('Vienna', 'Wien', 'Bécs', 16.37, 48.2), city('Minot', 'Minot', 'Minot', -101.3, 48.23)];
const wh = (to: [number, number], extra: Partial<Warhead> = {}): Warhead => ({
  id: `w${to.join('_')}`,
  actor: 'a',
  carrier: 'icbm',
  from: to,
  to,
  launchT: 0,
  detT: 10,
  yieldKt: 300,
  burst: 'air',
  path: [to, to],
  ...extra,
});

afterEach(() => setLocale('en'));

describe('placeName', () => {
  it('uses the scenario target name when there is one', () => {
    setLocale('de');
    expect(placeName(wh([16.37, 48.2], { targetName: { en: 'Vienna', de: 'Wien (Ziel)', hu: 'Bécs' } }), cities)).toBe('Wien (Ziel)');
  });
  it('names the nearest city, localized, without distance within 25 km', () => {
    setLocale('hu');
    expect(placeName(wh([16.5, 48.25]), cities)).toBe('Bécs');
  });
  it('adds the distance beyond 25 km', () => {
    setLocale('en');
    expect(placeName(wh([-101.3, 47.5]), cities)).toBe('81 km from Minot');
    setLocale('de');
    expect(placeName(wh([-101.3, 47.5]), cities)).toBe('81 km von Minot entfernt');
  });
  it('falls back to formatted coordinates far from any city or without cities', () => {
    setLocale('en');
    expect(placeName(wh([-30.5, -12.25]), cities)).toBe('12.25° S, 30.50° W');
    expect(placeName(wh([16.5, 48.25]), [])).toBe('48.25° N, 16.50° E');
    setLocale('hu');
    expect(placeName(wh([16.5, 48.25]), [])).toBe('48,25° É, 16,50° K');
  });
});

describe('Easer', () => {
  it('eases from the shown value to a new target over 300 ms and then rests', () => {
    const e = new Easer();
    e.set(100, 0);
    expect(e.value(0)).toBe(0);
    const mid = e.value(150);
    expect(mid).toBeGreaterThan(50); // ease-out: past the halfway mark at half time
    expect(mid).toBeLessThan(100);
    expect(e.value(300)).toBe(100);
    expect(e.animating(300)).toBe(false);
    e.set(200, 1000);
    expect(e.animating(1100)).toBe(true);
    // retargeting mid-flight starts from the currently shown value (no jump)
    const shown = e.value(1100);
    e.set(50, 1100);
    expect(e.value(1100)).toBeCloseTo(shown, 9);
    expect(e.value(1400)).toBe(50);
  });
  it('jump() sets the value without animation', () => {
    const e = new Easer();
    e.jump(42);
    expect(e.value(0)).toBe(42);
    expect(e.animating(0)).toBe(false);
  });
});

describe('logPlan', () => {
  const entry = (t: number): LogEntry => ({ t, text: { en: `${t}`, de: `${t}`, hu: `${t}` }, severity: 'info' });
  const all = [entry(1), entry(2), entry(3), entry(4)];
  it('does nothing when the visible log did not change', () => {
    expect(logPlan(2, all[1]!, all.slice(0, 2))).toBe('none');
    expect(logPlan(0, null, [])).toBe('none');
  });
  it('appends when the log grew past the same last entry', () => {
    expect(logPlan(2, all[1]!, all.slice(0, 4))).toBe('append');
    expect(logPlan(0, null, all.slice(0, 1))).toBe('append');
  });
  it('rebuilds on a backward seek or a different log (new scenario, casualties arrived)', () => {
    expect(logPlan(4, all[3]!, all.slice(0, 2))).toBe('rebuild');
    expect(logPlan(2, entry(2), all.slice(0, 3))).toBe('rebuild');
    expect(logPlan(2, all[1]!, [])).toBe('rebuild');
  });
});

describe('pickDetonation', () => {
  // A toy projection: 10 px per degree, no wrap.
  const project = (p: [number, number]): [number, number] => [p[0] * 10, -p[1] * 10];
  const dets = [wh([0, 0]), wh([1, 0]), wh([1.05, 0], { id: 'later' })];
  it('returns the index of the nearest detonation within the pixel radius', () => {
    expect(pickDetonation(dets, 0.2, project, 2, 0, 12)).toBe(0);
    expect(pickDetonation(dets, 1, project, 11, 0, 12)).toBe(2);
  });
  it('returns -1 when nothing is close enough', () => {
    expect(pickDetonation(dets, 5, project, 50, 0, 12)).toBe(-1);
    expect(pickDetonation([], 0, project, 0, 0, 12)).toBe(-1);
  });
  it('compares against the world copy nearest the click longitude', () => {
    const d = [wh([179.5, 0])];
    // Click at lng -180.3 (left copy): 179.5 is shifted to -180.5 before projecting.
    expect(pickDetonation(d, -180.3, project, -1803, 0, 12)).toBe(0);
  });
});

describe('spaceActivatesTarget', () => {
  it('leaves Space to keyboard-focused buttons and form controls', () => {
    const b = document.createElement('button');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    document.body.append(b, cb);
    b.focus();
    expect(spaceActivatesTarget(b)).toBe(true);
    expect(spaceActivatesTarget(cb)).toBe(true);
    const span = document.createElement('span');
    b.append(span);
    expect(spaceActivatesTarget(span)).toBe(true);
  });
  it('keeps Space as play/pause elsewhere', () => {
    const div = document.createElement('div');
    document.body.append(div);
    expect(spaceActivatesTarget(div)).toBe(false);
    expect(spaceActivatesTarget(document.body)).toBe(false);
    expect(spaceActivatesTarget(null)).toBe(false);
  });
});
