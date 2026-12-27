// Printable report of what is on screen (Playback or a Decision run): the scenario, the moment, the changes or
// decisions, the counters, the global-effect estimates, a summary of the methodology and the sources. Printed with
// the browser's own dialog, which can also save it as a PDF: no library, nothing leaves the page.
import { fmtCompact, fmtDuration, fmtNumber, fmtUtcDate, fmtYield, loc, t } from '../i18n';
import { globalEffects } from '../sim/global';
import type { HealthEffects } from '../sim/health';
import type { Variant } from '../scenarios/variant';
import type { Scenario, Stats } from '../sim/types';
import { h } from './dom';
import { fmtPct } from './globalPanel';
import { fmtPerBed, HEALTH_TOP_COUNTRIES } from './healthPanel';

export interface ReportData {
  mode: 'playback' | 'decision';
  title: string;
  /** Year and kind of the scenario, e.g. "1962 · Historical what-if". */
  meta: string;
  summary: string;
  /** Playback: the changes to the scenario (empty when none). Decision: the side and every decision taken. */
  changes: string[];
  elapsedSec: number;
  utcMs: number;
  stats: Stats;
  /** Fallout deaths on days 3–14, outside the counters. */
  later: number;
  /** People in burned areas (global-effects input); null while the casualty estimate is still being computed. */
  burned: number | null;
  /** The scenario's population year, if any (src/sim/period.ts). */
  populationYear?: number;
  /** Health care and buildings estimate (src/sim/health.ts) with localised country names; null while pending. */
  health?: { effects: HealthEffects; names: Record<string, string> } | null;
  /** Deaths of the original scenario at this moment, for a modified version; null otherwise. */
  originalDeaths: number | null;
  /** The scenario's own sources (historical scenarios), as citations; empty for none. */
  scenarioSources: string[];
  /** Link that reopens this run, or null. */
  link: string | null;
  createdMs: number;
}

/** Methodology sections summarised in the report (first paragraph each) and the one printed in full. */
const SUMMARY_SECTIONS = ['scope', 'blast', 'casualties', 'fallout', 'global', 'period', 'health'] as const;
const LIMITS_PARAGRAPHS = 6;
const SOURCES = 9;

/** The changes a Modify-scenario variant makes to `base`, one line each in the editor's words; empty for none. */
export function variantChanges(base: Scenario, v: Variant): string[] {
  const out: string[] = [];
  for (const a of base.actors) {
    const pct = v.share[a.id];
    if (pct !== undefined && pct !== 100) {
      out.push(`${t('editor.share', { name: loc(a.name) })}: ${pct === 0 ? t('editor.shareNone') : `${pct} %`}`);
    }
  }
  if (v.yieldPct !== 100) out.push(`${t('editor.yield')}: ${v.yieldPct} %`);
  if (v.burst !== 'keep') out.push(`${t('editor.burst')}: ${t(v.burst === 'air' ? 'editor.burstAir' : 'editor.burstSurface')}`);
  if (v.windDeg !== null) {
    const dir = t('editor.dirs').split('|')[Math.round(v.windDeg / 45) % 8] ?? '';
    out.push(`${t('editor.wind')}: ${t('editor.windTo', { dir })}`);
  }
  if (v.shelter) out.push(`${t('editor.shelter')}: ${t('editor.shelterMost')}`);
  return out;
}

const oneDecimal = (v: number): string => fmtNumber(Math.round(v * 10) / 10);

function row(label: string, value: string): HTMLElement {
  return h('tr', '', {}, [h('th', '', { scope: 'row' }, [label]), h('td', '', {}, [value])]);
}

/** The report as a detached element; `printReport` shows it to the print dialog. */
export function buildReport(d: ReportData): HTMLElement {
  const sec = (heading: string, ...children: (Node | string)[]): HTMLElement =>
    h('section', 'rp-sec', {}, [h('h2', 'rp-h', {}, [heading]), ...children]);

  const head = h('header', 'rp-head', {}, [
    h('p', 'rp-kicker', {}, [t('report.kicker')]),
    h('h1', 'rp-title', {}, [d.title]),
    h('p', 'rp-meta', {}, [`${d.meta} · ${t(d.mode === 'playback' ? 'report.modePlayback' : 'report.modeDecision')}`]),
    h('p', 'rp-summary', {}, [d.summary]),
    h('p', 'rp-moment', {}, [t('report.moment', { elapsed: fmtDuration(d.elapsedSec), utc: `${fmtUtcDate(d.utcMs)} ${new Date(d.utcMs).toISOString().slice(11, 19)}` })]),
  ]);

  const changes = h('ul', 'rp-list');
  for (const c of d.changes) changes.append(h('li', '', {}, [c]));
  const changesSec = sec(
    t(d.mode === 'playback' ? 'report.changes' : 'report.decisions'),
    d.changes.length ? changes : h('p', 'rp-p', {}, [t('report.noChanges')]),
  );

  const s = d.stats;
  const table = h('table', 'rp-table', {}, [
    h('tbody', '', {}, [
      row(t('stats.detonations'), fmtNumber(s.detonations)),
      row(t('stats.yield'), fmtYield(s.megatons * 1000)),
      row(t('stats.deaths'), fmtNumber(Math.round(s.deaths))),
      row(t('stats.injured'), fmtNumber(Math.round(s.injured))),
      row(t('stats.affected'), fmtNumber(Math.round(s.affected))),
    ]),
  ]);
  const figures = sec(t('report.figures'), table);
  if (d.later >= 1) figures.append(h('p', 'rp-p', {}, [t('stats.later', { n: fmtCompact(Math.round(d.later)) })]));
  if (d.originalDeaths !== null) {
    figures.append(h('p', 'rp-p', {}, [t('report.original', { deaths: fmtNumber(Math.round(d.originalDeaths)) })]));
  }

  const global = sec(t('global.title'));
  if (d.burned === null) global.append(h('p', 'rp-p', {}, [t('global.pending')]));
  else {
    const g = globalEffects(d.burned, d.populationYear);
    if (s.detonations === 0 || !g.measurable) global.append(h('p', 'rp-p', {}, [t('global.none')]));
    else {
      const range = (v: { low: number; central: number; high: number }, f: (n: number) => string): string =>
        `${f(v.central)} (${t('global.range', { low: f(v.low), high: f(v.high) })})`;
      global.append(
        h('p', 'rp-p', {}, [t('global.intro')]),
        h('table', 'rp-table', {}, [
          h('tbody', '', {}, [
            row(t('global.soot'), range(g.soot, (n) => t('global.tg', { n: oneDecimal(n) }))),
            row(t('global.cooling'), range(g.cooling, (n) => t('global.deg', { n: oneDecimal(n) }))),
            row(t('global.calories'), range(g.calories, fmtPct)),
            row(t('global.famine'), range(g.famine, (n) => fmtCompact(Math.round(n)))),
          ]),
        ]),
      );
    }
  }

  let health: HTMLElement | null = null;
  const he = d.health?.effects;
  if (he && s.detonations > 0 && he.severePop + he.moderatePop + he.injured > 0) {
    const people = (n: number): string => fmtCompact(Math.round(n));
    const rangeOf = (v: { low: number; central: number; high: number }, f: (n: number) => string): string =>
      `${f(v.central)} (${t('global.range', { low: f(v.low), high: f(v.high) })})`;
    const top = he.countries.filter((c) => c.injured > 0).slice(0, HEALTH_TOP_COUNTRIES);
    health = sec(
      t('health.title'),
      h('p', 'rp-p', {}, [t('health.intro')]),
      h('table', 'rp-table', {}, [
        h('tbody', '', {}, [
          row(t('health.severe'), people(he.severePop)),
          row(t('health.moderate'), people(he.moderatePop)),
          row(t('health.beds'), rangeOf(he.bedsLost, people)),
          row(t('health.doctors'), people(he.doctorsHit)),
          ...top.map((c) => row(`${t('health.perBed')}: ${d.health!.names[c.iso!] ?? c.iso}`, rangeOf(c.injuredPerBed, fmtPerBed))),
        ]),
      ]),
    );
  }

  const method = sec(t('report.method'), h('p', 'rp-p', {}, [t('methodology.intro')]));
  for (const id of SUMMARY_SECTIONS) {
    method.append(h('h3', 'rp-h3', {}, [t(`methodology.${id}.h`)]), h('p', 'rp-p', {}, [t(`methodology.${id}.p1`)]));
  }
  method.append(h('h3', 'rp-h3', {}, [t('methodology.limits.h')]));
  for (let i = 1; i <= LIMITS_PARAGRAPHS; i++) method.append(h('p', 'rp-p', {}, [t(`methodology.limits.p${i}`)]));

  const sources = h('ul', 'rp-list');
  for (let i = 1; i <= SOURCES; i++) sources.append(h('li', '', {}, [t(`methodology.sources.s${i}`)]));
  const sourcesSec = sec(t('methodology.sources.h'), sources);
  if (d.scenarioSources.length) {
    const own = h('ul', 'rp-list');
    for (const c of d.scenarioSources) own.append(h('li', '', {}, [c]));
    sourcesSec.append(h('h3', 'rp-h3', {}, [t('report.scenarioSources')]), own);
  }

  const foot = h('footer', 'rp-foot', {}, [
    h('p', 'rp-p rp-strong', {}, [t('report.disclaimer')]),
    ...(d.link ? [h('p', 'rp-p rp-link', {}, [t('report.link', { url: d.link })])] : []),
    h('p', 'rp-p', {}, [t('report.created', { date: fmtUtcDate(d.createdMs) })]),
  ]);

  return h('article', 'report', { lang: document.documentElement.lang }, [head, changesSec, figures, ...(health ? [health] : []), global, method, sourcesSec, foot]);
}

/**
 * Prints `report`: it replaces the page for the print dialog only (print styles hide the app) and is removed
 * again afterwards. `win` is injectable for tests.
 */
export function printReport(report: HTMLElement, win: Pick<Window, 'print' | 'addEventListener' | 'removeEventListener'> = window): void {
  for (const old of document.querySelectorAll('.print-report')) old.remove(); // a dialog that never sent afterprint
  const holder = h('div', 'print-report', {}, [report]);
  document.body.append(holder);
  document.documentElement.classList.add('is-printing');
  const done = (): void => {
    win.removeEventListener('afterprint', done);
    holder.remove();
    document.documentElement.classList.remove('is-printing');
  };
  win.addEventListener('afterprint', done);
  win.print();
}
