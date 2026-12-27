// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setLocale } from '../../src/i18n';
import { getScenario } from '../../src/scenarios';
import { DEFAULT_VARIANT } from '../../src/scenarios/variant';
import { buildReport, printReport, variantChanges, type ReportData } from '../../src/ui/report';

const data = (over: Partial<ReportData> = {}): ReportData => ({
  mode: 'playback',
  title: 'Cuba, October 1962',
  meta: '1962 · Historical what-if',
  summary: 'A historical what-if.',
  changes: [],
  elapsedSec: 3600,
  utcMs: Date.parse('1962-10-27T22:00:00Z'),
  stats: { detonations: 600, megatons: 900, deaths: 100_000_000, injured: 40_000_000, affected: 180_000_000 },
  later: 150_000,
  burned: 200_000_000,
  originalDeaths: null,
  scenarioSources: [],
  link: 'https://example.test/#s=cuba-1962&t=3600',
  createdMs: Date.parse('2026-12-27T10:00:00Z'),
  ...over,
});

describe('report', () => {
  beforeEach(() => setLocale('en'));

  it('lists the scenario, the counters, the global estimates, the methodology, the sources and the link', () => {
    const el = buildReport(data());
    const text = el.textContent ?? '';
    expect(el.querySelector('.rp-title')?.textContent).toBe('Cuba, October 1962');
    expect(text).toContain('Scripted playback');
    expect(text).toContain('100,000,000');
    expect(text).toContain('Soot in the stratosphere');
    expect(text).toContain('How the figures are estimated');
    expect(el.querySelectorAll('.rp-sec').length).toBe(5);
    expect(text).toContain('#s=cuba-1962&t=3600');
    expect(text).toContain('Model estimates, not predictions');
    expect(text).toContain('None: the scenario as written.');
    expect(text).toContain('T+01:00:00 (Oct 27, 1962 22:00:00 UTC)');
    expect(text).not.toContain('Sources of the scenario');
  });

  it('says when the global estimate is not ready, and shows the original for a modified version', () => {
    const text = buildReport(data({ burned: null, originalDeaths: 97_000_000, changes: ['Warhead yield: 50 %'] })).textContent ?? '';
    expect(text).toContain('Computed once the casualty estimate is in.');
    expect(text).toContain('97,000,000 estimated deaths');
    expect(text).toContain('Warhead yield: 50 %');
  });

  it('lists the scenario\'s own sources', () => {
    const text = buildReport(data({ scenarioSources: ['M. Dobbs, One Minute to Midnight, 2008.'] })).textContent ?? '';
    expect(text).toContain('Sources of the scenario');
    expect(text).toContain('One Minute to Midnight');
  });

  it('labels a Decision run and its decisions', () => {
    const text = buildReport(data({ mode: 'decision', changes: ['Decision 1: Hold'] })).textContent ?? '';
    expect(text).toContain('Decision mode');
    expect(text).toContain('Decisions taken');
    expect(text).toContain('Decision 1: Hold');
  });

  it('is translated', () => {
    setLocale('hu');
    expect(buildReport(data()).textContent).toContain('Hogyan becsüljük a számokat');
  });

  it('describes every change of a variant and none for the default', () => {
    const s = getScenario('cuba-1962')!;
    expect(variantChanges(s, DEFAULT_VARIANT)).toEqual([]);
    const lines = variantChanges(s, { share: { ussr: 0, usa: 50 }, yieldPct: 50, burst: 'surface', windDeg: 90, shelter: true });
    expect(lines).toEqual([
      'Launched by Soviet Union: None',
      'Launched by United States: 50 %',
      'Warhead yield: 50 %',
      'Burst height: All surface bursts (more fallout)',
      'Fallout wind: Towards east',
      'Shelter from fallout: Most people shelter (cellars, ~10× protection)',
    ]);
  });

  it('prints from a holder that is removed after printing', () => {
    const listeners: Record<string, () => void> = {};
    const win = {
      print: vi.fn(() => expect(document.querySelector('.print-report .report')).not.toBeNull()),
      addEventListener: (k: string, f: () => void) => (listeners[k] = f),
      removeEventListener: vi.fn(),
    };
    printReport(buildReport(data()), win as unknown as Window);
    expect(win.print).toHaveBeenCalledOnce();
    expect(document.documentElement.classList.contains('is-printing')).toBe(true);
    listeners.afterprint!();
    expect(document.querySelector('.print-report')).toBeNull();
    expect(document.documentElement.classList.contains('is-printing')).toBe(false);
  });
});

describe('report: health care and buildings, food calories', () => {
  beforeEach(() => setLocale('en'));

  it('prints the health estimate with country names when there is one, and the calories row', async () => {
    const { healthEffects } = await import('../../src/sim/health');
    const effects = healthEffects([{ iso: 'USA', deaths: 1e6, injured: 2e6, severePop: 3e6, moderatePop: 4e6 }], 1962);
    const el = buildReport(data({ health: { effects, names: { USA: 'United States' } }, populationYear: 1962 }));
    const text = el.textContent ?? '';
    expect(el.querySelectorAll('.rp-sec').length).toBe(6);
    expect(text).toContain('Health care and buildings (estimate)');
    expect(text).toContain('Injured per hospital bed still standing: United States');
    expect(text).toContain('Food calories, year 2');
    expect(text).toContain('Historical scenarios: population of the year');
    expect(buildReport(data({ health: null })).querySelectorAll('.rp-sec').length).toBe(5);
  });
});
