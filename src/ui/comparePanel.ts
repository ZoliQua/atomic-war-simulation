// "Compared with the original" section of the right panel: shown while a modified version (src/scenarios/variant.ts)
// of a registry scenario is on screen. Same counters as the live data, for the original and this version, at the
// same moment of the timeline. Plain differences only: no "saved" or "better" wording.
import { fmtCompact, fmtDuration, fmtNumber, t } from '../i18n';
import { globalEffects } from '../sim/global';
import type { Stats } from '../sim/types';
import { h } from './dom';

/** Counters plus the people in burned areas (the global-effects input, src/sim/global.ts). */
export type CompareStats = Stats & { burned: number; populationYear?: number };

const oneDecimal = (v: number): string => fmtNumber(Math.round(v * 10) / 10);

const ROWS: { label: string; get: (s: CompareStats) => number; fmt: (v: number) => string }[] = [
  { label: 'stats.detonations', get: (s) => s.detonations, fmt: (v) => fmtNumber(Math.round(v)) },
  { label: 'stats.yield', get: (s) => s.megatons, fmt: (v) => t('stats.megatons', { n: oneDecimal(v) }) },
  { label: 'stats.deaths', get: (s) => s.deaths, fmt: (v) => fmtCompact(Math.round(v)) },
  { label: 'stats.injured', get: (s) => s.injured, fmt: (v) => fmtCompact(Math.round(v)) },
  { label: 'stats.affected', get: (s) => s.affected, fmt: (v) => fmtCompact(Math.round(v)) },
  // Global effects, central estimates (the ranges are in the Global effects section).
  { label: 'global.soot', get: (s) => globalEffects(s.burned).soot.central, fmt: (v) => t('global.tg', { n: oneDecimal(v) }) },
  { label: 'global.cooling', get: (s) => globalEffects(s.burned).cooling.central, fmt: (v) => t('global.deg', { n: oneDecimal(v) }) },
  { label: 'global.famine', get: (s) => globalEffects(s.burned, s.populationYear).famine.central, fmt: (v) => fmtCompact(Math.round(v)) },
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
  base: CompareStats | null;
  variant: CompareStats | null;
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
      set(a!, v.base ? r.fmt(r.get(v.base)) : '—');
      set(b!, v.variant ? r.fmt(r.get(v.variant)) : '—');
      const diff = v.base && v.variant ? diffParts(r.get(v.base), r.get(v.variant), r.fmt) : { abs: '—', pct: '' };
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
