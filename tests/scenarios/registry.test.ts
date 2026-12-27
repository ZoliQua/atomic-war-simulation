// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SCENARIO_ID, SCENARIOS, blocTint, filterScenarios, loadFilter, saveFilter, startupScenarioId, visibleList } from '../../src/scenarios';
import { makeScenario } from '../fixtures/scenario';

const fic2047 = makeScenario({ id: 'fic-2047', type: 'fictional', year: 2047 });
const real2030 = makeScenario({ id: 'real-2030', type: 'real', year: 2030 });
const fic2040 = makeScenario({ id: 'fic-2040', type: 'fictional', year: 2040 });
const real2026 = makeScenario({ id: 'real-2026', type: 'real', year: 2026 });
const real2028 = makeScenario({ id: 'real-2028', type: 'real', year: 2028 });
const all = [fic2047, real2030, fic2040, real2026, real2028];
const ids = (l: { id: string }[]) => l.map((s) => s.id);

describe('filterScenarios', () => {
  it('real: only real scenarios, by year', () => {
    expect(ids(filterScenarios(all, 'real'))).toEqual(['real-2026', 'real-2028', 'real-2030']);
  });
  it('mixed: real first, then fictional, each by year', () => {
    expect(ids(filterScenarios(all, 'mixed'))).toEqual(['real-2026', 'real-2028', 'real-2030', 'fic-2040', 'fic-2047']);
  });
  it('does not mutate the input', () => {
    const copy = [...all];
    filterScenarios(all, 'mixed');
    expect(all).toEqual(copy);
  });
});

describe('visibleList', () => {
  it('keeps a loaded fictional scenario loaded but hides it under the real filter', () => {
    const v = visibleList(all, 'real', 'fic-2040');
    expect(ids(v.list)).toEqual(['real-2026', 'real-2028', 'real-2030']);
    expect(v.loadedHidden).toBe(true);
  });
  it('shows the loaded scenario under mixed', () => {
    const v = visibleList(all, 'mixed', 'fic-2040');
    expect(v.list).toContain(fic2040);
    expect(v.loadedHidden).toBe(false);
  });
  it('a visible or absent loaded id is never hidden', () => {
    expect(visibleList(all, 'real', 'real-2028').loadedHidden).toBe(false);
    expect(visibleList(all, 'real', null).loadedHidden).toBe(false);
    expect(visibleList(all, 'real', 'no-such-id').loadedHidden).toBe(false);
  });
});

describe('filter persistence', () => {
  beforeEach(() => localStorage.clear());
  it('defaults to mixed', () => {
    expect(loadFilter()).toBe('mixed');
  });
  it('round-trips through localStorage aws.filter', () => {
    saveFilter('real');
    expect(localStorage.getItem('aws.filter')).toBe('real');
    expect(loadFilter()).toBe('real');
  });
  it('ignores garbage', () => {
    localStorage.setItem('aws.filter', 'bogus');
    expect(loadFilter()).toBe('mixed');
  });
});

describe('startup scenario', () => {
  it('is india-pakistan by default, and that scenario is registered and real', () => {
    expect(DEFAULT_SCENARIO_ID).toBe('india-pakistan');
    expect(SCENARIOS.find((s) => s.id === DEFAULT_SCENARIO_ID)?.type).toBe('real');
    expect(startupScenarioId(SCENARIOS, 'mixed')).toBe('india-pakistan');
    expect(startupScenarioId(SCENARIOS, 'real')).toBe('india-pakistan');
  });
  it('falls back to the first visible scenario when the default is hidden or missing', () => {
    expect(startupScenarioId(all, 'real', 'fic-2040')).toBe('real-2026');
    expect(startupScenarioId(all, 'mixed', 'no-such-id')).toBe('real-2026');
    expect(startupScenarioId(all, 'mixed', 'fic-2040')).toBe('fic-2040');
  });
  it('falls back to the first registered scenario when the filter shows none', () => {
    expect(startupScenarioId([fic2047, fic2040], 'real', 'no-such-id')).toBe('fic-2047');
  });
});

describe('blocTint', () => {
  const actors = [
    { id: 'a', name: { en: 'A', de: 'A', hu: 'A' }, color: [10, 20, 30] as [number, number, number], countries: ['USA', 'CAN'], warheads: 1 },
    { id: 'b', name: { en: 'B', de: 'B', hu: 'B' }, color: [40, 50, 60] as [number, number, number], countries: ['RUS'], warheads: 1 },
  ];
  it('maps every member country of a fictional scenario to its bloc colour', () => {
    expect(blocTint(makeScenario({ type: 'fictional', actors }))).toEqual({ USA: [10, 20, 30], CAN: [10, 20, 30], RUS: [40, 50, 60] });
  });
  it('is undefined for real scenarios, so the map is not tinted', () => {
    expect(blocTint(makeScenario({ type: 'real', actors }))).toBeUndefined();
  });
  it('tints every registered fictional scenario, with no country in two blocs', () => {
    const fictional = SCENARIOS.filter((s) => s.type === 'fictional');
    expect(fictional.length).toBeGreaterThanOrEqual(1);
    for (const s of fictional) {
      const all = s.actors.flatMap((a) => a.countries);
      expect(new Set(all).size, s.id).toBe(all.length);
      expect(Object.keys(blocTint(s) ?? {}).length, s.id).toBe(all.length);
    }
  });
});

describe('historical what-ifs', () => {
  it('use the population of their year, and only the historical ones do', async () => {
    const { SCENARIOS } = await import('../../src/scenarios');
    const { isPeriodYear } = await import('../../src/sim/period');
    for (const s of SCENARIOS) {
      if (s.historical) {
        expect(s.populationYear, s.id).toBe(s.year);
        expect(isPeriodYear(s.populationYear), s.id).toBe(true);
        expect(s.sources?.length, s.id).toBeGreaterThan(0);
      } else expect(s.populationYear, s.id).toBeUndefined();
    }
  });
});
