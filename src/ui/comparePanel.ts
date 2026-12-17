// "Compared with the original" section of the right panel: shown while a modified version (src/scenarios/variant.ts)
// of a registry scenario is on screen. Same counters as the live data, for the original and this version, at the
// same moment of the timeline. Plain differences only: no "saved" or "better" wording.
import { fmtCompact, fmtDuration, fmtNumber, t } from '../i18n';
import type { Stats } from '../sim/types';
import { h } from './dom';

type Key = 'detonations' | 'megatons' | 'deaths' | 'injured' | 'affected';

const ROWS: { key: Key; label: string; fmt: (v: number) => string }[] = [
  { key: 'detonations', label: 'stats.detonations', fmt: (v) => fmtNumber(Math.round(v)) },
  { key: 'megatons', label: 'stats.yield', fmt: (v) => t('stats.megatons', { n: fmtNumber(Math.round(v * 10) / 10) }) },
  { key: 'deaths', label: 'stats.deaths', fmt: (v) => fmtCompact(Math.round(v)) },
  { key: 'injured', label: 'stats.injured', fmt: (v) => fmtCompact(Math.round(v)) },
  { key: 'affected', label: 'stats.affected', fmt: (v) => fmtCompact(Math.round(v)) },
];

const MINUS = '−';

/**
 * The difference as `+1.2M` / `−300` / `0`, and as a share of the original (`+25 %`); no share when the original
 * is 0 or the share rounds to 0.
 */
export function diffParts(base: number, variant: number, fmt: (v: number) => string): { abs: string; pct: string } {
  const d = variant - base;
  if (fmt(Math.abs(d)) === fmt(0)) return { abs: fmt(0), pct: '' };
  const sign = d < 0 ? MINUS : '+';
  const pct = base === 0 ? 0 : Math.round((Math.abs(d) / base) * 100);
  return { abs: `${sign}${fmt(Math.abs(d))}`, pct: pct === 0 ? '' : `${sign}${fmtNumber(pct)} %` };
}

export interface CompareValues {
  /** Original and this version at the current moment; null while still being computed. */
  base: Stats | null;
  variant: Stats | null;
  /** Deaths by the end of the timeline, for the closing line. */
  baseEndDeaths: number | null;
  variantEndDeaths: number | null;
  durationSec: number;
  failed: boolean;
}

export interface ComparePanel {
  readonly el: HTMLElement;
  /** Shows the section with these values, or hides it (null). */
  update(v: CompareValues | null): void;
  relabel(): void;
}

export function createComparePanel(): ComparePanel {
  const heading = h('h2', 'pn-heading');
  const head = [h('span', 'cmp-h'), h('span', 'cmp-h'), h('span', 'cmp-h'), h('span', 'cmp-h')];
  const cells = ROWS.map(() => [h('span', 'cmp-k'), h('span', 'cmp-v'), h('span', 'cmp-v'), h('span', 'cmp-v cmp-d'), h('span', 'cmp-pct')]);
  const grid = h('div', 'cmp-grid', { role: 'table' }, [
    h('div', 'cmp-row cmp-head', { role: 'row' }, head),
    ...cells.map(([k, a, b, d, pct]) => h('div', 'cmp-row', { role: 'row' }, [k!, a!, b!, h('span', 'cmp-dc', {}, [d!, pct!])])),
  ]);
  const end = h('p', 'cmp-end');
  const note = h('p', 'cmp-note');
  const el = h('section', 'pn-section cmp', {}, [heading, grid, end, note]);
  el.hidden = true;

  let last: CompareValues | null = null;
  /** Last text written per cell, so a frame that changes nothing writes nothing. */
  const shown = new Map<HTMLElement, string>();
  const set = (e: HTMLElement, text: string): void => {
    if (shown.get(e) === text) return;
    shown.set(e, text);
    e.textContent = text;
  };

  function paint(): void {
    const v = last;
    el.hidden = v === null;
    if (!v) return;
    ROWS.forEach((r, i) => {
      const [, a, b, d, pct] = cells[i]!;
      set(a!, v.base ? r.fmt(v.base[r.key]) : '—');
      set(b!, v.variant ? r.fmt(v.variant[r.key]) : '—');
      const diff = v.base && v.variant ? diffParts(v.base[r.key], v.variant[r.key], r.fmt) : { abs: '—', pct: '' };
      set(d!, diff.abs);
      set(pct!, diff.pct);
    });
    const fmt = ROWS[2]!.fmt;
    set(
      end,
      v.failed
        ? t('compare.failed')
        : v.baseEndDeaths !== null && v.variantEndDeaths !== null
          ? t('compare.atEnd', { time: fmtDuration(v.durationSec), base: fmt(v.baseEndDeaths), variant: fmt(v.variantEndDeaths) })
          : '',
    );
  }

  function relabel(): void {
    heading.textContent = t('compare.title');
    const labels = ['', t('compare.original'), t('compare.variant'), t('compare.diff')];
    head.forEach((e, i) => set(e, labels[i]!));
    ROWS.forEach((r, i) => set(cells[i]![0]!, t(r.label)));
    note.textContent = t('compare.note');
    shown.clear();
    paint();
  }

  relabel();

  return {
    el,
    update(v) {
      last = v;
      paint();
    },
    relabel,
  };
}
