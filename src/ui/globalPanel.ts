// "Global effects (estimate)" section of the right panel: soot, peak cooling and people at risk of famine for the
// detonations up to the moment shown, each with its range, the reasons for the range, and the map controls
// (estimate and years after the war) for the schematic cooling layer. Model: src/sim/global.ts.
import { fmtCompact, fmtNumber, t } from '../i18n';
import { coolingFor, globalEffects, type Estimate, type Range } from '../sim/global';
import { COOLING_STOPS } from '../render/globalLayer';
import { h, setAttr } from './dom';

export interface GlobalMapState {
  on: boolean;
  estimate: Estimate;
  /** Years after the war shown on the map. */
  years: number;
}

export interface GlobalPanelOptions {
  onMap(state: GlobalMapState): void;
}

export interface GlobalPanel {
  readonly el: HTMLElement;
  readonly map: GlobalMapState;
  /** People in burned areas so far; null while casualties are still being computed, or to hide (hidden=true). */
  update(burnedPop: number | null, hidden?: boolean, populationYear?: number): void;
  /** Sets the map state (from a shared link) and reports it like a user change. */
  setMap(state: GlobalMapState): void;
  relabel(): void;
}

const ESTIMATES: Estimate[] = ['low', 'central', 'high'];
const MAX_YEARS = 10;

const oneDecimal = (v: number): string => fmtNumber(Math.round(v * 10) / 10);
const fmtTg = (v: number): string => t('global.tg', { n: v < 10 ? oneDecimal(v) : fmtNumber(Math.round(v)) });
const fmtDeg = (v: number): string => t('global.deg', { n: oneDecimal(v) });
const fmtPeople = (v: number): string => fmtCompact(Math.round(v));
export const fmtPct = (v: number): string => t('global.pct', { n: `${v < 0 ? '−' : v > 0 ? '+' : ''}${fmtNumber(Math.round(Math.abs(v)))}` });

export function createGlobalPanel(opts: GlobalPanelOptions): GlobalPanel {
  const map: GlobalMapState = { on: false, estimate: 'central', years: 2 };
  let burned: number | null = null;
  let popYear: number | undefined;

  const heading = h('h2', 'pn-heading');
  const intro = h('p', 'gl-intro');
  const status = h('p', 'gl-status');
  const rows = (['soot', 'cooling', 'calories', 'famine'] as const).map((key) => ({
    key,
    label: h('span', 'gl-k'),
    value: h('span', 'gl-v'),
    range: h('span', 'gl-r'),
  }));
  const list = h('div', 'gl-rows', {}, rows.map((r) => h('div', 'gl-row', {}, [r.label, r.value, r.range])));

  const mapBtn = h('button', 'gl-btn gl-map', { type: 'button', 'aria-pressed': 'false' });
  const estLabel = h('span', 'gl-label');
  const estBtns = ESTIMATES.map((e) => h('button', 'gl-est', { type: 'button', 'data-estimate': e }));
  const estGroup = h('div', 'gl-ests', { role: 'group' }, estBtns);
  const yearLabel = h('label', 'gl-label');
  const year = h('input', 'gl-year', { type: 'range', min: '0', max: String(MAX_YEARS), step: '0.25', value: String(map.years) });
  const yearValue = h('p', 'gl-year-v', { role: 'status' });
  const legendLabel = h('span', 'gl-label');
  const legendBar = h('div', 'gl-legend-bar');
  const lastStop = COOLING_STOPS[COOLING_STOPS.length - 1]![0];
  const legendTicks = h(
    'div',
    'gl-legend-ticks',
    {},
    COOLING_STOPS.slice(2).map(([c]) => {
      const tick = h('span', '', {}, [`${c}`]);
      tick.style.left = `${(c / lastStop) * 100}%`;
      return tick;
    }),
  );
  const controls = h('div', 'gl-controls', {}, [
    h('div', 'gl-field', {}, [estLabel, estGroup]),
    h('div', 'gl-field', {}, [yearLabel, year, yearValue]),
    h('div', 'gl-field', {}, [legendLabel, legendBar, legendTicks]),
  ]);
  controls.hidden = true;

  const whySummary = h('summary', 'gl-why-h');
  const whyItems = [1, 2, 3, 4].map(() => h('li', ''));
  const why = h('details', 'gl-why', {}, [whySummary, h('ul', '', {}, whyItems)]);
  const sources = h('p', 'gl-sources');
  const body = h('div', 'gl-body', {}, [list, mapBtn, controls, why, sources]);
  const el = h('section', 'pn-section gl', {}, [heading, intro, status, body]);
  el.hidden = true;

  // The ramp of the map colours, as a CSS gradient over 0..20 °C.
  const last = lastStop;
  legendBar.style.background = `linear-gradient(to right, ${COOLING_STOPS.map(([c, k]) => `rgba(${k[0]}, ${k[1]}, ${k[2]}, ${Math.max(0.08, k[3] / 255)}) ${(c / last) * 100}%`).join(', ')})`;

  const emit = (): void => opts.onMap({ ...map });

  mapBtn.addEventListener('click', () => {
    map.on = !map.on;
    paint();
    emit();
  });
  estBtns.forEach((b, i) =>
    b.addEventListener('click', () => {
      map.estimate = ESTIMATES[i]!;
      paint();
      emit();
    }),
  );
  year.addEventListener('input', () => {
    map.years = Number(year.value);
    paint();
    emit();
  });

  let shown = '';
  function paint(): void {
    const ready = burned !== null;
    const g = globalEffects(burned ?? 0, popYear);
    const measurable = ready && g.measurable;
    status.hidden = measurable;
    status.textContent = ready ? t('global.none') : t('global.pending');
    body.hidden = !measurable;
    if (!measurable) return;
    const set = (r: (typeof rows)[number], v: Range, fmt: (n: number) => string): void => {
      r.value.textContent = fmt(v.central);
      r.range.textContent = t('global.range', { low: fmt(v.low), high: fmt(v.high) });
    };
    set(rows[0]!, g.soot, fmtTg);
    set(rows[1]!, g.cooling, fmtDeg);
    set(rows[2]!, g.calories, fmtPct);
    set(rows[3]!, g.famine, fmtPeople);
    setAttr(mapBtn, 'aria-pressed', map.on ? 'true' : 'false');
    controls.hidden = !map.on;
    estBtns.forEach((b, i) => setAttr(b, 'aria-pressed', ESTIMATES[i] === map.estimate ? 'true' : 'false'));
    yearValue.textContent = t('global.yearValue', {
      y: fmtNumber(map.years),
      c: oneDecimal(coolingFor(burned!, map.estimate, map.years)),
      estimate: t(`global.${map.estimate}`).toLowerCase(),
    });
  }

  function relabel(): void {
    heading.textContent = t('global.title');
    intro.textContent = t('global.intro');
    rows.forEach((r) => (r.label.textContent = t(`global.${r.key}`)));
    mapBtn.textContent = t('global.map');
    estLabel.textContent = t('global.estimate');
    estBtns.forEach((b, i) => (b.textContent = t(`global.${ESTIMATES[i]!}`)));
    yearLabel.textContent = t('global.year');
    legendLabel.textContent = `${t('global.legend')} (°C)`;
    whySummary.textContent = t('global.whyTitle');
    whyItems.forEach((li, i) => (li.textContent = t(`global.why${i + 1}`)));
    sources.textContent = t('global.sources');
    shown = '';
    paint();
  }

  relabel();

  return {
    el,
    map,
    update(next, hidden = false, populationYear?: number) {
      el.hidden = hidden;
      if (hidden) return;
      // Repaint only when the rounded input changes (it changes once per detonation at most).
      const key = next === null ? 'pending' : `${Math.round(next / 1000)}|${populationYear ?? ''}`;
      if (key === shown) return;
      shown = key;
      burned = next;
      popYear = populationYear;
      paint();
    },
    setMap(state) {
      map.on = state.on;
      map.estimate = state.estimate;
      map.years = Math.min(MAX_YEARS, Math.max(0, state.years));
      year.value = String(map.years);
      paint();
      emit();
    },
    relabel,
  };
}
