// Mode B target picker: up to three of the side's own sites, a weapon / yield / burst per site, an estimate, Confirm / Back.
import { buildDecisionLayers } from '../../render/decisionLayers';
import { pickToLaunch, weaponsInRange } from '../../decision/strikes';
import type { CrisisSide, StrikePick, Weapon } from '../../decision/types';
import { fmtCompact, fmtNumber, fmtYield, loc, t } from '../../i18n';
import { expandScenario } from '../../sim/expand';
import type { Burst } from '../../sim/effects';
import type { Warhead } from '../../sim/types';
import { h } from '../dom';

/** i18n `decision.confirmFull`: city count and compact estimated deaths of a full strike. */
export function fullStrikeConfirmText(cities: number, deaths: number): string {
  return t('decision.confirmFull', { cities, deaths: fmtCompact(Math.round(deaths)) });
}

export interface TargetPickerOptions {
  side: CrisisSide;
  estimate: (w: Warhead) => Promise<{ deaths: number }>;
  setLayers: (layers: ReturnType<typeof buildDecisionLayers>) => void;
  /** Registers the map-click handler for a decision-site id (the controller wires it to `app.onPick`). */
  onSiteClick: (cb: (siteId: string) => void) => void;
}

export interface TargetPicker {
  readonly el: HTMLElement;
  pick(max: 3): Promise<StrikePick[] | null>;
  cancel(): void;
  relabel(): void;
}

/** The warhead the game would launch for this pick (same expansion as the running scenario). */
export function pickWarhead(side: CrisisSide, p: StrikePick): Warhead {
  const ev = pickToLaunch(side, p, 0);
  const x = expandScenario({
    id: 'pick', type: 'fictional', year: 0, title: { en: '', de: '', hu: '' }, summary: { en: '', de: '', hu: '' },
    startUtc: '2000-01-01T00:00:00Z', durationSec: 1, seed: 1, actors: [side.actor], events: [ev],
  });
  return x.warheads[0]!;
}

/** Maximum range first, then a short kind name, so same-kind weapons read differently even in a narrow select. */
export function weaponLabel(w: Weapon): string {
  return t('decision.picker.weaponLabel', { kind: t(`decision.picker.kindShort.${w.kind}`), km: fmtNumber(w.maxRangeKm) });
}

/** The full label (long kind name and range), used as the select's tooltip. */
export function weaponTitle(w: Weapon): string {
  return t('decision.picker.weaponTitle', { kind: t(`decision.picker.kind.${w.kind}`), km: fmtNumber(w.maxRangeKm) });
}

const BURSTS: Burst[] = ['air', 'surface'];

export function createTargetPicker(opts: TargetPickerOptions): TargetPicker {
  const { side } = opts;
  const el = h('div', 'tp');
  el.hidden = true;
  let max = 3;
  let picks: StrikePick[] = [];
  let focus: string | null = null;
  let active: ((r: StrikePick[] | null) => void) | null = null;
  let seq = 0;
  const estCache = new Map<string, number>();

  const title = h('h3', 'tp-title');
  const hint = h('p', 'tp-hint');
  const note = h('p', 'tp-note');
  const list = h('div', 'tp-list');
  const est = h('p', 'tp-estimate');
  const summary = h('p', 'tp-summary');
  const back = h('button', 'tp-back', { type: 'button' });
  const confirm = h('button', 'tp-confirm', { type: 'button' });
  el.append(title, hint, note, list, est, summary, h('div', 'tp-actions', {}, [back, confirm]));

  const key = (p: StrikePick) => `${p.siteId}|${p.weaponId}|${p.yieldKt}|${p.burst}`;
  const siteOf = (id: string) => side.targets.find((s) => s.id === id)!;

  // Layers are rebuilt only when the selection or the previewed pick changes.
  function pushLayers(): void {
    const f = picks.find((p) => p.siteId === focus);
    opts.setLayers(
      buildDecisionLayers({
        sites: side.targets,
        selected: picks.map((p) => p.siteId),
        preview: f ? { at: siteOf(f.siteId).place.at, yieldKt: f.yieldKt, burst: f.burst } : null,
      }),
    );
  }

  const defaultPick = (siteId: string): StrikePick | null => {
    const site = siteOf(siteId);
    const w = weaponsInRange(side.weapons, site.place.at)[0];
    if (!w) return null;
    return { siteId, weaponId: w.id, yieldKt: w.yields[0]!, burst: site.burst };
  };

  function sel<T extends string | number>(cls: string, label: string, values: T[], cur: T, text: (v: T) => string, onChange: (v: string) => void, title?: string): HTMLElement {
    const s = h('select', cls, { 'aria-label': label, ...(title ? { title } : {}) });
    for (const v of values) {
      const o = h('option', undefined, { value: String(v) }, [text(v)]);
      if (v === cur) o.selected = true;
      s.append(o);
    }
    s.addEventListener('change', () => onChange(s.value));
    return h('label', 'tp-field', {}, [h('span', 'tp-label', {}, [label]), s]);
  }

  function renderList(): void {
    list.replaceChildren();
    if (picks.length === 0) list.append(h('p', 'tp-empty', {}, [t('decision.picker.empty')]));
    for (const p of picks) {
      const site = siteOf(p.siteId);
      const inRange = weaponsInRange(side.weapons, site.place.at);
      const w = inRange.find((x) => x.id === p.weaponId) ?? inRange[0]!;
      const remove = h('button', 'tp-remove', { type: 'button' }, [t('decision.picker.remove')]);
      remove.addEventListener('click', () => toggle(p.siteId));
      const row = h('div', 'tp-site', { 'data-site': p.siteId }, [
        h('div', 'tp-site-head', {}, [h('span', 'tp-site-name', {}, [loc(site.place.name)]), remove]),
        sel('tp-weapon', t('decision.picker.weapon'), inRange.map((x) => x.id), w.id, (id) => weaponLabel(inRange.find((x) => x.id === id)!), (v) => edit(p.siteId, { weaponId: v, yieldKt: inRange.find((x) => x.id === v)!.yields[0]! }), weaponTitle(w)),
        sel('tp-yield', t('decision.picker.yield'), w.yields, p.yieldKt, (v) => fmtYield(v), (v) => edit(p.siteId, { yieldKt: Number(v) })),
        sel('tp-burst', t('decision.picker.burst'), BURSTS, p.burst, (v) => t(`burst.${v}`), (v) => edit(p.siteId, { burst: v as Burst })),
      ]);
      row.addEventListener('click', () => {
        if (focus !== p.siteId) {
          focus = p.siteId;
          pushLayers();
        }
      });
      list.append(row);
    }
  }

  function edit(siteId: string, patch: Partial<StrikePick>): void {
    picks = picks.map((p) => (p.siteId === siteId ? { ...p, ...patch } : p));
    focus = siteId;
    refresh();
  }

  function toggle(siteId: string): void {
    if (!active || !side.targets.some((s) => s.id === siteId)) return;
    if (picks.some((p) => p.siteId === siteId)) {
      picks = picks.filter((p) => p.siteId !== siteId);
      if (focus === siteId) focus = picks[picks.length - 1]?.siteId ?? null;
      note.textContent = '';
    } else if (picks.length >= max) {
      note.textContent = t('decision.picker.max', { max });
      return;
    } else {
      const p = defaultPick(siteId);
      if (!p) return;
      picks = [...picks, p];
      focus = siteId;
      note.textContent = '';
    }
    refresh();
  }

  function renderSummary(deaths: number | null | 'error'): void {
    const n = picks.length;
    confirm.disabled = n === 0;
    if (n === 0) {
      summary.textContent = '';
      est.textContent = '';
      return;
    }
    const kt = fmtYield(picks.reduce((s, p) => s + p.yieldKt, 0));
    if (deaths === 'error') {
      est.textContent = t('decision.picker.unavailable');
      summary.textContent = t('decision.picker.summaryNoEstimate', { n, kt });
      return;
    }
    const d = deaths === null ? '…' : fmtCompact(Math.round(deaths));
    est.textContent = t('decision.picker.estimate', { deaths: d });
    summary.textContent = t('decision.picker.summary', { n, kt, deaths: d });
  }

  function refresh(): void {
    renderList();
    pushLayers();
    renderSummary(null);
    const mine = ++seq;
    const snapshot = picks;
    void Promise.all(
      snapshot.map(async (p) => {
        const k = key(p);
        let d = estCache.get(k);
        if (d === undefined) {
          d = (await opts.estimate(pickWarhead(side, p))).deaths;
          estCache.set(k, d);
        }
        return d;
      }),
    )
      .then((ds) => {
        if (mine === seq) renderSummary(ds.reduce((s, v) => s + v, 0));
      })
      .catch(() => {
        if (mine === seq) renderSummary('error');
      });
  }

  function relabel(): void {
    title.textContent = t('decision.picker.title');
    hint.textContent = t('decision.picker.hint', { max });
    back.textContent = t('decision.picker.back');
    confirm.textContent = t('decision.picker.confirm');
    if (active) {
      renderList();
      renderSummary(null);
      if (picks.length) refresh();
    }
  }

  function finish(r: StrikePick[] | null): void {
    const done = active;
    if (!done) return;
    active = null;
    seq++;
    picks = [];
    focus = null;
    el.hidden = true;
    opts.setLayers([]);
    done(r);
  }

  opts.onSiteClick(toggle);
  back.addEventListener('click', () => finish(null));
  confirm.addEventListener('click', () => {
    if (picks.length > 0) finish(picks);
  });
  relabel();

  return {
    el,
    pick(m) {
      finish(null);
      max = m;
      picks = [];
      focus = null;
      note.textContent = '';
      return new Promise((resolve) => {
        active = resolve;
        el.hidden = false;
        relabel();
        refresh();
      });
    },
    cancel: () => finish(null),
    relabel,
  };
}
