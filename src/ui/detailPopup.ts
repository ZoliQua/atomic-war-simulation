import type { City } from '../data/basemap';
import { fmtCompact, fmtDuration, fmtNumber, fmtYield, loc, t } from '../i18n';
import { effectRadii, type EffectRadii } from '../sim/effects';
import type { LngLat } from '../sim/geo';
import { impactAt } from '../sim/timeline';
import type { CasualtyResult, Scenario, Warhead } from '../sim/types';
import { h, TextSlot } from './dom';
import { placeName } from './placeName';
import { utcClock } from './topBar';

/** Click tolerance around a detonation marker, CSS pixels. */
export const PICK_PX = 12;
/** Gap between the marker and the popup, CSS pixels. */
const OFFSET_PX = 16;

/** Shifts `lng` by whole turns so it lies within ±180° of `ref` (the world copy the user is looking at). */
export function nearestCopy(lng: number, ref: number): number {
  return lng + 360 * Math.round((ref - lng) / 360);
}

/**
 * Index of the detonation nearest the click at screen (`x`, `y`) within `maxPx`, or -1. Each ground zero is
 * compared on the world copy nearest `clickLng`; on ties the later detonation (drawn on top) wins.
 */
export function pickDetonation(
  detonated: readonly Warhead[],
  clickLng: number,
  project: (p: [number, number]) => [number, number],
  x: number,
  y: number,
  maxPx: number,
): number {
  let best = -1;
  let bestD2 = maxPx * maxPx;
  const p: [number, number] = [0, 0];
  for (let i = 0; i < detonated.length; i++) {
    const to = detonated[i]!.to;
    p[0] = nearestCopy(to[0], clickLng);
    p[1] = to[1];
    const [sx, sy] = project(p);
    const d2 = (sx - x) ** 2 + (sy - y) ** 2;
    if (d2 <= bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  return best;
}

export interface PopupTarget {
  index: number;
  warhead: Warhead;
  scenario: Scenario;
  startMs: number;
}

export interface DetailPopupDeps {
  /** Screen position (CSS px, relative to the map) of a ground zero, on the world copy in view. */
  project(at: LngLat): [number, number] | null;
  /** People per km² at a ground zero. */
  density(at: LngLat): Promise<number>;
  cities(): readonly City[];
}

export interface DetailPopup {
  readonly el: HTMLElement;
  readonly isOpen: boolean;
  open(target: PopupTarget, t: number, casualties: CasualtyResult | null): void;
  close(): void;
  /** Per rendered frame: closes when `t` is before the detonation, refreshes the impact numbers. */
  update(t: number, casualties: CasualtyResult | null): void;
  /** Re-anchors to the marker after the view moved. */
  reposition(): void;
  relabel(): void;
  destroy(): void;
}

const RADII: { key: keyof EffectRadii; label: string }[] = [
  { key: 'fireball', label: 'popup.fireball' },
  { key: 'psi20', label: 'popup.psi20' },
  { key: 'psi5', label: 'popup.psi5' },
  { key: 'thermal3rd', label: 'popup.thermal' },
  { key: 'rad500', label: 'popup.rad500' },
  { key: 'psi1', label: 'popup.psi1' },
];

/** Details of one detonation, opened by clicking its marker on the map. */
export function createDetailPopup(deps: DetailPopupDeps): DetailPopup {
  const kicker = h('span', 'dp-kicker');
  const title = h('h3', 'dp-title');
  const closeBtn = h('button', 'dp-close', { type: 'button' }, ['×']);
  const body = h('div', 'dp-body');
  const el = h('div', 'detail-popup', { role: 'dialog' }, [h('header', 'dp-head', {}, [h('div', 'dp-titles', {}, [kicker, title]), closeBtn]), body]);
  el.hidden = true;

  let target: PopupTarget | null = null;
  let casualties: CasualtyResult | null = null;
  let lastSec = Number.NaN;
  let densityValue: number | null | 'error' = null;
  let densityReq = 0;
  let slots: { deaths: TextSlot; injured: TextSlot; affected: TextSlot } | null = null;
  let densitySlot: TextSlot | null = null;

  closeBtn.addEventListener('click', () => close());
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && target) close();
  };
  window.addEventListener('keydown', onKey);

  const row = (k: string, v: HTMLElement | string, cls = '') => h('div', `dp-row ${cls}`, {}, [h('dt', 'dp-k', {}, [t(k)]), h('dd', 'dp-v', {}, [v])]);

  function paintImpact(tNow: number): void {
    if (!target || !slots) return;
    const imp = casualties?.impacts[target.index];
    if (!imp) {
      const p = t('popup.pending');
      slots.deaths.set(p);
      slots.injured.set(p);
      slots.affected.set(p);
      return;
    }
    const v = impactAt(imp, tNow - target.warhead.detT);
    slots.deaths.set(fmtCompact(Math.round(v.deaths)));
    slots.injured.set(fmtCompact(Math.round(v.injured)));
    slots.affected.set(fmtCompact(Math.round(v.affected)));
  }

  function paintDensity(): void {
    if (!densitySlot) return;
    if (densityValue === null) densitySlot.set(t('popup.pending'));
    else if (densityValue === 'error') densitySlot.set(t('popup.unavailable'));
    else densitySlot.set(t('popup.densityValue', { n: fmtNumber(Math.round(densityValue)) }));
  }

  /** Builds the whole body in the current locale (on open and on locale change only). */
  function render(tNow: number): void {
    if (!target) return;
    const { warhead: w, scenario } = target;
    const actor = scenario.actors.find((a) => a.id === w.actor);
    kicker.textContent = t('popup.title');
    title.textContent = placeName(w, deps.cities());
    closeBtn.setAttribute('aria-label', t('panel.close'));
    closeBtn.title = t('panel.close');
    el.setAttribute('aria-label', `${t('popup.title')}: ${title.textContent}`);

    const actorEl = h('span', 'dp-actor', {}, [loc(actor?.name ?? { en: w.actor, de: w.actor, hu: w.actor })]);
    if (actor) actorEl.style.setProperty('--actor', `rgb(${actor.color.join(', ')})`);
    const r = effectRadii(w.yieldKt, w.burst);
    const km = (v: number) => t('popup.km', { n: fmtNumber(v, { maximumFractionDigits: v < 10 ? 1 : 0 }) });
    const deaths = h('dd', 'dp-v is-grave');
    const injured = h('dd', 'dp-v');
    const affected = h('dd', 'dp-v');
    const dens = h('dd', 'dp-v');
    slots = { deaths: new TextSlot(deaths), injured: new TextSlot(injured), affected: new TextSlot(affected) };
    densitySlot = new TextSlot(dens);
    const pair = (k: string, v: HTMLElement) => h('div', 'dp-row', {}, [h('dt', 'dp-k', {}, [t(k)]), v]);

    body.replaceChildren(
      h('dl', 'dp-list', {}, [
        row('popup.actor', actorEl),
        row('popup.carrier', t(`carrier.${w.carrier}`)),
        row('popup.yield', fmtYield(w.yieldKt)),
        row('popup.burst', t(`burst.${w.burst}`)),
        row('popup.time', `${utcClock(target.startMs + w.detT * 1000)} UTC · ${fmtDuration(w.detT)}`),
      ]),
      h('h4', 'dp-sub', {}, [t('popup.radii')]),
      h('dl', 'dp-list dp-radii', {}, RADII.map((d) => row(d.label, km(r[d.key])))),
      h('h4', 'dp-sub', {}, [t('popup.impact')]),
      h('dl', 'dp-list', {}, [pair('popup.deaths', deaths), pair('popup.injured', injured), pair('popup.affected', affected), pair('popup.density', dens)]),
      h('p', 'dp-note', {}, [t('popup.note')]),
    );
    paintImpact(tNow);
    paintDensity();
    lastSec = Math.floor(tNow);
  }

  function reposition(): void {
    if (!target) return;
    const p = deps.project(target.warhead.to);
    const parent = el.parentElement;
    if (!p || !parent) return;
    const W = parent.clientWidth;
    const H = parent.clientHeight;
    const w = el.offsetWidth;
    const hgt = el.offsetHeight;
    let left = p[0] + OFFSET_PX;
    if (left + w > W - 8) left = p[0] - OFFSET_PX - w;
    left = Math.max(8, Math.min(W - w - 8, left));
    const top = Math.max(8, Math.min(H - hgt - 8, p[1] - hgt / 2));
    el.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  }

  function close(): void {
    target = null;
    slots = null;
    densitySlot = null;
    densityReq++;
    el.hidden = true;
  }

  return {
    el,
    get isOpen() {
      return target !== null;
    },
    open(tg, tNow, c) {
      target = tg;
      casualties = c;
      densityValue = null;
      const req = ++densityReq;
      deps
        .density(tg.warhead.to)
        .then((d) => {
          if (req !== densityReq) return;
          densityValue = d;
          paintDensity();
        })
        .catch((err: unknown) => {
          console.error(err);
          if (req !== densityReq) return;
          densityValue = 'error';
          paintDensity();
        });
      el.hidden = false;
      render(tNow);
      reposition();
    },
    close,
    update(tNow, c) {
      if (!target) return;
      if (tNow < target.warhead.detT) {
        close();
        return;
      }
      const sec = Math.floor(tNow);
      if (c === casualties && sec === lastSec) return;
      casualties = c;
      lastSec = sec;
      paintImpact(tNow);
    },
    reposition,
    relabel() {
      if (!target) return;
      render(lastSec);
      paintDensity();
      reposition();
    },
    destroy() {
      window.removeEventListener('keydown', onKey);
      close();
    },
  };
}
