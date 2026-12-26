// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { de } from '../../src/i18n/de';
import { en } from '../../src/i18n/en';
import { hu } from '../../src/i18n/hu';
import { setLocale } from '../../src/i18n';
import type { DecisionPoint } from '../../src/decision/types';
import { createReviewPanel, type ReviewData } from '../../src/ui/decision/reviewPanel';

const BANNED = /win|lose|success|fail|better|worse|score|grade|victory|gewonnen|verloren|besser|schlechter|nyert|vesztett|jobb|rosszabb/i;
const collect = (n: unknown, out: string[] = []): string[] => {
  if (typeof n === 'string') out.push(n);
  else if (n && typeof n === 'object') for (const v of Object.values(n)) collect(v, out);
  return out;
};

const pt = (index: number, t: number): DecisionPoint => ({
  index,
  t,
  timeSec: 60,
  prompt: { en: 'p', de: 'p', hu: 'p' },
  levels: [0, 1, 2],
  incoming: 0,
});
const data = (over: Partial<ReviewData> = {}): ReviewData => ({
  points: [pt(0, 3600), pt(1, 7200)],
  decisions: [{ level: 1 }, { level: 0 }],
  adversaryLevels: [0, 2],
  final: { detonations: 3, megatons: 0.1, deaths: 1234, injured: 99, affected: 5 },
  comparison: null,
  scenarioId: 'india-pakistan',
  ended: 'rounds',
  ...over,
});
const mk = () => {
  const o = { onReplay: vi.fn(), onOpenScenario: vi.fn(), onClose: vi.fn(), onBack: vi.fn() };
  return { o, p: createReviewPanel(o) };
};
afterEach(() => setLocale('en'));

describe('review panel', () => {
  it('has one row per decision with both levels', () => {
    const { p } = mk();
    p.show(data());
    const rows = p.el.querySelectorAll('.rv-row');
    expect(rows).toHaveLength(2);
    expect(rows[0]!.textContent).toContain('T+01:00:00');
    expect(rows[0]!.textContent).toContain('Raise alert');
    expect(rows[0]!.textContent).toContain('Hold');
    expect(rows[1]!.textContent).toContain('Demonstration');
  });
  it('names how the run ended, right under the heading', () => {
    const { p } = mk();
    for (const k of ['ceasefire', 'exchange', 'rounds', 'time'] as const) {
      p.show(data({ ended: k }));
      const end = p.el.querySelector('.rv-end')!;
      expect(end.textContent).toBe(en.review.end[k]);
      expect(end.previousElementSibling!.classList.contains('pn-heading')).toBe(true);
    }
    setLocale('hu');
    p.relabel();
    expect(p.el.querySelector('.rv-end')!.textContent).toBe(hu.review.end.time);
  });
  it('marks the final figures unavailable when the end-of-run computation failed', () => {
    const { p } = mk();
    p.show(data({ final: null, comparisonUnavailable: true }));
    expect(p.el.querySelector('.rv-final-unavailable')!.textContent).toBe(en.review.finalUnavailable);
    expect(p.el.querySelector('.rv-stats')).toBeNull();
    expect(p.el.querySelector('.rv-compare')!.textContent).toBe(en.review.unavailable);
    expect(p.el.querySelectorAll('.rv-row')).toHaveLength(2);
    expect(p.el.querySelector('button[data-act="back"]')).not.toBeNull();
  });
  it('shows final counters', () => {
    const { p } = mk();
    p.show(data());
    expect(p.el.textContent).toContain('1,234');
  });
  it('comparison: computing, then calm/escalated text, or unavailable', () => {
    const { p } = mk();
    p.show(data());
    expect(p.el.querySelector('.rv-compare')!.textContent).toContain('…');
    p.show(data({ comparison: { deaths: 500, escalated: false } }));
    expect(p.el.querySelector('.rv-compare')!.textContent).toContain('On this path: 500 deaths. On your path: 1,234.');
    p.show(data({ comparison: { deaths: 500, escalated: true } }));
    expect(p.el.querySelector('.rv-compare')!.textContent).toContain('used nuclear weapons');
    p.show(data({ decisions: [{ level: 0 }, { level: 0 }], comparison: { deaths: 1234, escalated: true } }));
    expect(p.el.querySelector('.rv-compare')!.textContent).toBe('You held at every point; this is that path: 1,234 deaths.');
    p.show(data({ comparisonUnavailable: true }));
    expect(p.el.querySelector('.rv-compare')!.textContent).not.toMatch(/\d/);
    expect(p.el.querySelector('.rv-compare')!.textContent).not.toContain('…');
  });
  it('buttons call the callbacks', () => {
    const { o, p } = mk();
    p.show(data());
    const btn = (k: string) => p.el.querySelector<HTMLButtonElement>(`button[data-act="${k}"]`)!;
    btn('watch').click();
    expect(o.onOpenScenario).toHaveBeenCalledWith('india-pakistan');
    btn('replay').click();
    expect(o.onReplay).toHaveBeenCalled();
    btn('scrub').click();
    expect(o.onClose).toHaveBeenCalledTimes(1);
    btn('back').click();
    expect(o.onBack).toHaveBeenCalled();
  });
  it('relabels on locale change', () => {
    const { p } = mk();
    p.show(data());
    setLocale('de');
    p.relabel();
    expect(p.el.textContent).toContain('Alarmstufe');
  });
  it('has no game framing in review.* (EN/DE/HU)', () => {
    for (const d of [en, de, hu]) for (const s of collect((d as unknown as { review: unknown }).review)) expect(s).not.toMatch(/\bgame|\bspiel|scrub|játék/i);
    expect(en.review.heading).toBe('Review of this crisis');
    expect(en.review.scrub).toBe('Go through the timeline');
    expect(en.review.replay).toBe('Run the crisis again');
  });
  it('has no evaluative words in review.* (EN/DE/HU)', () => {
    for (const d of [en, de, hu]) for (const s of collect((d as unknown as { review: unknown }).review)) expect(s).not.toMatch(BANNED);
  });
});

describe('review global effects', () => {
  it('shows a central-estimate line for both paths when the burned population is known, and nothing otherwise', () => {
    setLocale('en');
    const { p } = mk();
    p.show(data());
    expect(p.el.querySelector('.rv-global')).toBeNull();
    p.show(data({ final: { detonations: 3, megatons: 1, deaths: 1, injured: 1, affected: 1, burned: 30e6 }, comparison: { deaths: 0, burned: 0, escalated: false } }));
    const lines = [...p.el.querySelectorAll('.rv-global-line')].map((e) => e.textContent);
    expect(lines[0]).toMatch(/^Your path: 4\.5 Tg of soot, peak cooling 1\.\d °C, .+ at risk of starvation$/);
    expect(lines[1]).toBe('Holding at every point: too little smoke for a marked global climate effect');
  });
});
