import type { City } from '../data/basemap';
import { fmtYield, loc, t } from '../i18n';
import type { LogEntry, SimState } from '../sim/types';
import { h } from './dom';
import { placeName } from './placeName';
import { utcClock } from './topBar';

/** Rows kept in the DOM; older entries drop off the bottom. */
export const MAX_LOG_ROWS = 200;

/**
 * How to bring the rendered log (`shownLen` entries, the last being `shownLast`) up to `log`:
 * nothing changed, append the new tail, or rebuild (backward seek, or a different log: new scenario/casualties).
 * Log entries are stable objects per scenario, so identity of the last shown entry tells the cases apart.
 */
export function logPlan(shownLen: number, shownLast: LogEntry | null, log: readonly LogEntry[]): 'none' | 'append' | 'rebuild' {
  const sameHead = shownLen === 0 || log[shownLen - 1] === shownLast;
  if (log.length === shownLen) return sameHead ? 'none' : 'rebuild';
  if (log.length > shownLen && sameHead) return 'append';
  return 'rebuild';
}

export interface EventLog {
  readonly el: HTMLElement;
  /** Scenario start (epoch ms) for the UTC timestamps; clears the rows. */
  setScenario(startMs: number): void;
  /** Basemap cities, used to name unnamed targets. Triggers one rebuild. */
  setCities(cities: readonly City[]): void;
  update(s: SimState): void;
  relabel(): void;
}

/** Event log (right panel): newest on top, at most 200 rows, appended incrementally while playing. */
export function createEventLog(): EventLog {
  const heading = h('h2', 'pn-heading');
  const empty = h('p', 'lg-empty');
  const list = h('ol', 'lg-list', { 'aria-live': 'off' });
  const el = h('section', 'pn-section lg', {}, [heading, empty, list]);

  let startMs = 0;
  let cities: readonly City[] = [];
  let shownLen = 0;
  let shownLast: LogEntry | null = null;
  let last: SimState['log'] = [];

  const text = (e: LogEntry): string =>
    e.warhead && !e.warhead.targetName
      ? t('log.detonation', { name: placeName(e.warhead, cities), yield: fmtYield(e.warhead.yieldKt) })
      : loc(e.text);

  const row = (e: LogEntry): HTMLElement =>
    h('li', `lg-row sev-${e.severity}`, {}, [h('time', 'lg-t', {}, [utcClock(startMs + e.t * 1000)]), h('span', 'lg-x', {}, [text(e)])]);

  function rebuild(log: readonly LogEntry[]): void {
    const frag = document.createDocumentFragment();
    for (let i = log.length - 1; i >= Math.max(0, log.length - MAX_LOG_ROWS); i--) frag.append(row(log[i]!));
    list.replaceChildren(frag);
  }

  function append(log: readonly LogEntry[], from: number): void {
    const frag = document.createDocumentFragment();
    for (let i = log.length - 1; i >= from; i--) frag.append(row(log[i]!));
    list.prepend(frag);
    while (list.childElementCount > MAX_LOG_ROWS) list.lastElementChild!.remove();
  }

  function sync(log: readonly LogEntry[], force: boolean): void {
    last = log as SimState['log'];
    const plan = force ? 'rebuild' : logPlan(shownLen, shownLast, log);
    if (plan === 'none') return;
    if (plan === 'append' && log.length - shownLen < MAX_LOG_ROWS) append(log, shownLen);
    else rebuild(log);
    shownLen = log.length;
    shownLast = log.length > 0 ? log[log.length - 1]! : null;
    empty.hidden = log.length > 0;
  }

  function relabel(): void {
    heading.textContent = t('log.title');
    empty.textContent = t('log.empty');
    sync(last, true);
  }

  relabel();

  return {
    el,
    setScenario(ms) {
      startMs = ms;
      sync([], true);
    },
    setCities(c) {
      cities = c;
      sync(last, true);
    },
    update(s) {
      sync(s.log, false);
    },
    relabel,
  };
}
