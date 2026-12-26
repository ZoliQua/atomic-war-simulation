// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { createComparePanel, diffParts } from '../../src/ui/comparePanel';

const n = (v: number): string => String(Math.round(v));
const stats = (deaths: number) => ({ detonations: 10, megatons: 2.5, deaths, injured: 2 * deaths, affected: 5 * deaths, burned: 10 * deaths });

describe('diffParts', () => {
  it('signs the difference and gives it as a share of the original', () => {
    expect(diffParts(100, 125, n)).toEqual({ abs: '+25', pct: '+25 %' });
    expect(diffParts(200, 50, n)).toEqual({ abs: '−150', pct: '−75 %' });
  });
  it('no change reads as zero; no share for an original of zero or a share that rounds to 0', () => {
    expect(diffParts(100, 100, n)).toEqual({ abs: '0', pct: '' });
    expect(diffParts(100, 100.2, n)).toEqual({ abs: '0', pct: '' });
    expect(diffParts(0, 40, n)).toEqual({ abs: '+40', pct: '' });
    expect(diffParts(1000, 997, n)).toEqual({ abs: '−3', pct: '' });
  });
});

describe('compare panel', () => {
  it('is hidden until given values, and shows dashes while the original is computing', () => {
    const p = createComparePanel();
    expect(p.el.hidden).toBe(true);
    p.update({ base: null, variant: stats(1000), baseEndDeaths: null, variantEndDeaths: null, durationSec: 3600, failed: false });
    expect(p.el.hidden).toBe(false);
    const rows = [...p.el.querySelectorAll('.cmp-row:not(.cmp-head)')];
    expect(rows).toHaveLength(8);
    expect(rows[2]!.querySelectorAll('.cmp-v')[0]!.textContent).toBe('—');
    expect(rows[2]!.querySelector('.cmp-d')!.textContent).toBe('—');
    expect(p.el.querySelector('.cmp-end')!.textContent).toBe('');
  });

  it('fills both columns, the difference and the closing line', () => {
    const p = createComparePanel();
    p.update({ base: stats(4000), variant: stats(1000), baseEndDeaths: 9000, variantEndDeaths: 3000, durationSec: 3600, failed: false });
    const deaths = p.el.querySelectorAll('.cmp-row:not(.cmp-head)')[2]!;
    expect(deaths.querySelector('.cmp-d')!.textContent).toContain('−');
    expect(deaths.querySelector('.cmp-pct')!.textContent).toBe('\u221275 %');
    expect(p.el.querySelector('.cmp-end')!.textContent).toMatch(/9K.*3K/);
    p.update(null);
    expect(p.el.hidden).toBe(true);
  });

  it('adds soot, cooling and famine rows from the burned population', () => {
    const p = createComparePanel();
    p.update({ base: stats(4e6), variant: stats(1e6), baseEndDeaths: null, variantEndDeaths: null, durationSec: 3600, failed: false });
    const soot = p.el.querySelectorAll('.cmp-row:not(.cmp-head)')[5]!;
    expect(soot.querySelectorAll('.cmp-v')[0]!.textContent).toBe('6 Tg');
    expect(soot.querySelector('.cmp-d')!.textContent).toBe('\u22124.5 Tg');
  });
});
