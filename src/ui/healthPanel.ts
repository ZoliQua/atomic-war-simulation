// "Health care and buildings (estimate)" section of the right panel: people in the damage zones, hospital beds lost,
// physicians among the casualties and injured per remaining bed in the countries hit hardest, each with its range and
// the reasons for it. Model: src/sim/health.ts. Never part of the counters.
import { fmtCompact, fmtNumber, t } from '../i18n';
import { healthEffects, type CountryTotals, type HealthEffects } from '../sim/health';
import type { Range } from '../sim/global';
import { h } from './dom';

export interface HealthPanelOptions {
  /** Localised country name for an ISO alpha-3 code. */
  countryName(iso: string): string;
}

export interface HealthPanel {
  readonly el: HTMLElement;
  /** Per-country totals so far; null while casualties are still being computed. `hidden` hides the section. */
  update(totals: readonly CountryTotals[] | null, populationYear: number | undefined, hidden?: boolean): void;
  /** The last estimate shown (for the report); null before casualties are in. */
  readonly current: HealthEffects | null;
  relabel(): void;
}

/** Countries listed with their injured per remaining bed. */
export const HEALTH_TOP_COUNTRIES = 3;

const people = (v: number): string => fmtCompact(Math.round(v));
export const fmtPerBed = (v: number): string => (Number.isFinite(v) ? fmtNumber(v < 10 ? Math.round(v * 10) / 10 : Math.round(v)) : t('health.noBed'));
const range = (r: Range, fmt: (n: number) => string): string => t('global.range', { low: fmt(r.low), high: fmt(r.high) });

export function createHealthPanel(opts: HealthPanelOptions): HealthPanel {
  const heading = h('h2', 'pn-heading');
  const intro = h('p', 'gl-intro');
  const status = h('p', 'gl-status');
  const keys = ['severe', 'moderate', 'beds', 'doctors'] as const;
  const rows = keys.map((key) => ({ key, label: h('span', 'gl-k'), value: h('span', 'gl-v'), range: h('span', 'gl-r') }));
  const list = h('div', 'gl-rows', {}, rows.map((r) => h('div', 'gl-row', {}, [r.label, r.value, r.range])));
  const perBedHeading = h('p', 'gl-label hl-sub');
  const perBed = h('div', 'gl-rows hl-countries');
  const whySummary = h('summary', 'gl-why-h');
  const whyItems = [1, 2, 3, 4].map(() => h('li', ''));
  const why = h('details', 'gl-why', {}, [whySummary, h('ul', '', {}, whyItems)]);
  const sources = h('p', 'gl-sources');
  const body = h('div', 'gl-body', {}, [list, perBedHeading, perBed, why, sources]);
  const el = h('section', 'pn-section gl hl', {}, [heading, intro, status, body]);
  el.hidden = true;

  let totals: readonly CountryTotals[] | null = null;
  let year: number | undefined;
  let current: HealthEffects | null = null;

  function paint(): void {
    current = totals ? healthEffects(totals, year) : null;
    const g = current;
    const any = g !== null && g.severePop + g.moderatePop + g.injured > 0;
    status.hidden = any;
    status.textContent = g ? t('health.none') : t('global.pending');
    body.hidden = !any;
    if (!any) return;
    const set = (key: (typeof keys)[number], value: string, sub: string): void => {
      const r = rows.find((x) => x.key === key)!;
      r.value.textContent = value;
      r.range.textContent = sub;
    };
    set('severe', people(g.severePop), '');
    set('moderate', people(g.moderatePop), '');
    set('beds', people(g.bedsLost.central), range(g.bedsLost, people));
    set('doctors', people(g.doctorsHit), '');
    const top = g.countries.filter((c) => c.injured > 0).slice(0, HEALTH_TOP_COUNTRIES);
    perBedHeading.hidden = top.length === 0;
    perBed.replaceChildren(
      ...top.map((c) =>
        h('div', 'gl-row', {}, [
          h('span', 'gl-k', {}, [opts.countryName(c.iso!)]),
          h('span', 'gl-v', {}, [fmtPerBed(c.injuredPerBed.central)]),
          h('span', 'gl-r', {}, [range(c.injuredPerBed, fmtPerBed)]),
        ]),
      ),
    );
  }

  function relabel(): void {
    heading.textContent = t('health.title');
    intro.textContent = t('health.intro');
    rows.forEach((r) => (r.label.textContent = t(`health.${r.key}`)));
    perBedHeading.textContent = t('health.perBed');
    whySummary.textContent = t('health.whyTitle');
    whyItems.forEach((li, i) => (li.textContent = t(`health.why${i + 1}`)));
    sources.textContent = t('health.sources');
    paint();
  }

  relabel();

  return {
    el,
    update(next, populationYear, hidden = false) {
      el.hidden = hidden;
      if (hidden) return;
      totals = next;
      year = populationYear;
      paint();
    },
    get current() {
      return current;
    },
    relabel,
  };
}
