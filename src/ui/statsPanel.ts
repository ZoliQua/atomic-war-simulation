import { fmtCompact, fmtNumber, loc, t } from '../i18n';
import type { Scenario, SimState } from '../sim/types';
import { h, setAttr, TextSlot } from './dom';

/** Counter easing time. */
const EASE_MS = 300;
const easeOutCubic = (k: number): number => 1 - (1 - k) ** 3;

/**
 * A number shown with a short ease toward its latest target. Retargeting mid-flight starts from the value
 * currently shown, so counters never jump. No allocation.
 */
export class Easer {
  private from = 0;
  private to = 0;
  private t0 = 0;

  set(target: number, now: number): void {
    if (target === this.to) return;
    this.from = this.value(now);
    this.to = target;
    this.t0 = now;
  }

  jump(v: number): void {
    this.from = this.to = v;
    this.t0 = -Infinity;
  }

  value(now: number): number {
    const k = (now - this.t0) / EASE_MS;
    if (k >= 1) return this.to;
    if (k <= 0) return this.from;
    return this.from + (this.to - this.from) * easeOutCubic(k);
  }

  animating(now: number): boolean {
    return now - this.t0 < EASE_MS && this.from !== this.to;
  }
}

type Fmt = (v: number) => string;
const fmtCount: Fmt = (v) => fmtNumber(Math.round(v));
const fmtPeople: Fmt = (v) => fmtCompact(Math.round(v));
const fmtMt: Fmt = (v) => t('stats.megatons', { n: fmtNumber(Math.round(v * 10) / 10) });

interface Counter {
  key: string;
  label: HTMLElement;
  slot: TextSlot;
  ease: Easer;
  fmt: Fmt;
  /** Casualty counters show a dash until the worker result exists. */
  casualty: boolean;
  /** Last value written, so formatting only runs when the eased value moved. */
  shown: number;
}

export interface StatsPanel {
  readonly el: HTMLElement;
  /** New scenario: counters reset to zero without easing. */
  reset(): void;
  /** Sets counter targets from the frame's state (call per rendered frame). */
  update(s: SimState, casualtiesReady: boolean, now: number): void;
  /** Advances the easing (call every animation frame; returns immediately when nothing moves). */
  tick(now: number): void;
  /** Small "updating" marker for a quiet same-timeline refresh (Decision mode) instead of the map overlay. */
  setUpdating(on: boolean): void;
  /** Further fallout deaths on days 3–14 (outside the counters): a line under them while above 0. */
  setLater(deaths: number): void;
  relabel(): void;
}

/** Live counters (right panel). All numbers come straight from `SimState`, so they always match the map. */
export function createStatsPanel(): StatsPanel {
  const heading = h('h2', 'pn-heading');
  const note = h('p', 'st-note');
  const updating = h('span', 'st-updating', { role: 'status' });
  updating.hidden = true;
  const list = h('dl', 'st-list');
  const counters: Counter[] = [];
  const add = (key: string, fmt: Fmt, casualty: boolean, cls = '') => {
    const label = h('dt', 'st-k');
    const value = h('dd', `st-v ${cls}`);
    list.append(h('div', 'st-row', {}, [label, value]));
    counters.push({ key, label, slot: new TextSlot(value), ease: new Easer(), fmt, casualty, shown: Number.NaN });
  };
  add('stats.detonations', fmtCount, false);
  add('stats.yield', fmtMt, false);
  add('stats.inFlight', fmtCount, false, 'is-dim');
  add('stats.deaths', fmtPeople, true, 'is-grave');
  add('stats.injured', fmtPeople, true);
  add('stats.affected', fmtPeople, true);
  const later = h('p', 'st-later');
  later.hidden = true;
  let laterShown = '';
  let laterValue = 0;
  const paintLater = (): void => {
    const text = laterValue >= 1 ? t('stats.later', { n: fmtPeople(laterValue) }) : '';
    if (text === laterShown) return;
    laterShown = text;
    later.textContent = text;
    later.hidden = text === '';
  };
  const el = h('section', 'pn-section st', {}, [h('div', 'st-head', {}, [heading, updating]), list, later, note]);

  let ready = false;
  let animating = false;
  const valueOf = (s: SimState, i: number): number => {
    switch (i) {
      case 0: return s.stats.detonations;
      case 1: return s.stats.megatons;
      case 2: return s.inFlight.length;
      case 3: return s.stats.deaths;
      case 4: return s.stats.injured;
      default: return s.stats.affected;
    }
  };

  function paint(now: number): void {
    animating = false;
    for (const c of counters) {
      if (c.casualty && !ready) {
        c.slot.set('—');
        continue;
      }
      if (c.ease.animating(now)) animating = true;
      const v = c.ease.value(now);
      if (v === c.shown) continue;
      c.shown = v;
      c.slot.set(c.fmt(v));
    }
  }

  function relabel(): void {
    heading.textContent = t('panel.liveData');
    note.textContent = t('panel.estimates');
    updating.textContent = t('stats.updating');
    laterShown = '';
    paintLater();
    for (const c of counters) {
      c.label.textContent = t(c.key);
      c.shown = Number.NaN;
      c.slot.invalidate();
      if (c.casualty) setAttr(c.slot.el, 'title', ready ? '' : t('stats.pending'));
    }
    paint(performance.now());
  }

  relabel();

  return {
    el,
    setLater(deaths) {
      laterValue = deaths;
      paintLater();
    },
    reset() {
      ready = false;
      for (const c of counters) {
        c.ease.jump(0);
        c.shown = Number.NaN;
      }
      relabel();
    },
    update(s, casualtiesReady, now) {
      if (casualtiesReady !== ready) {
        ready = casualtiesReady;
        for (const c of counters) {
          if (!c.casualty) continue;
          c.shown = Number.NaN;
          setAttr(c.slot.el, 'title', ready ? '' : t('stats.pending'));
        }
      }
      for (let i = 0; i < counters.length; i++) {
        const c = counters[i]!;
        // The in-flight count is exact (it is what the map shows this frame); everything else eases.
        if (i === 2) c.ease.jump(valueOf(s, i));
        else c.ease.set(valueOf(s, i), now);
      }
      paint(now);
    },
    tick(now) {
      if (animating) paint(now);
    },
    setUpdating(on) {
      updating.hidden = !on;
    },
    relabel,
  };
}

interface ArsenalRow {
  id: string;
  total: number;
  name: HTMLElement;
  fill: HTMLElement;
  pct: TextSlot;
  row: HTMLElement;
  left: number;
}

export interface ArsenalPanel {
  readonly el: HTMLElement;
  setScenario(scenario: Scenario): void;
  update(s: SimState): void;
  relabel(): void;
}

/** Parties with their remaining arsenal (left panel): one bar per actor from `SimState.arsenalLeft`. */
export function createArsenalPanel(): ArsenalPanel {
  const heading = h('h2', 'pn-heading');
  const list = h('ul', 'ar-list');
  const el = h('section', 'pn-section ar', {}, [heading, list]);
  let rows: ArsenalRow[] = [];
  let scenario: Scenario | null = null;

  function paintRow(r: ArsenalRow, left: number, force: boolean): void {
    if (left === r.left && !force) return;
    r.left = left;
    const f = r.total > 0 ? Math.max(0, Math.min(1, left / r.total)) : 0;
    r.fill.style.transform = `scaleX(${f})`;
    r.pct.set(fmtNumber(f, { style: 'percent' }));
    setAttr(r.row, 'title', t('stats.left', { n: fmtNumber(left), total: fmtNumber(r.total) }));
  }

  function relabel(): void {
    heading.textContent = t('panel.parties');
    for (const r of rows) {
      const a = scenario?.actors.find((x) => x.id === r.id);
      if (a) r.name.textContent = loc(a.name);
      r.pct.invalidate();
      paintRow(r, r.left, true);
    }
  }

  relabel();

  return {
    el,
    setScenario(sc) {
      scenario = sc;
      list.replaceChildren();
      rows = sc.actors.map((a) => {
        const name = h('span', 'ar-name');
        const pct = h('span', 'ar-pct');
        const fill = h('span', 'ar-fill');
        fill.style.background = `rgb(${a.color[0]}, ${a.color[1]}, ${a.color[2]})`;
        const swatch = h('span', 'ar-swatch', { 'aria-hidden': 'true' });
        swatch.style.background = fill.style.background;
        const row = h('li', 'ar-row', {}, [h('div', 'ar-head', {}, [swatch, name, pct]), h('span', 'ar-bar', {}, [fill])]);
        list.append(row);
        return { id: a.id, total: a.warheads, name, fill, pct: new TextSlot(pct), row, left: a.warheads };
      });
      relabel();
    },
    update(s) {
      for (const r of rows) paintRow(r, s.arsenalLeft[r.id] ?? r.total, false);
    },
    relabel,
  };
}
