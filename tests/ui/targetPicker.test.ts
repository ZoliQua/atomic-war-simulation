// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CRISES } from '../../src/decision/crises';
import type { CrisisSide } from '../../src/decision/types';
import { setLocale } from '../../src/i18n';
import { createTargetPicker, fullStrikeConfirmText } from '../../src/ui/decision/targetPicker';

afterEach(() => {
  document.body.replaceChildren();
  setLocale('en');
});

const base = CRISES[0]!.sides[0];
const side: CrisisSide = { ...base, weapons: [...base.weapons, { id: 'short', kind: 'missile', maxRangeKm: 10, yields: [5], from: [[0, 0]] }] };

function setup() {
  let click: (id: string) => void = () => {};
  const setLayers = vi.fn();
  const estimate = vi.fn(async () => ({ deaths: 1_000_000 }));
  const p = createTargetPicker({ side, estimate, setLayers, onSiteClick: (cb) => (click = cb) });
  document.body.append(p.el);
  return { p, click: (id: string) => click(id), setLayers, estimate };
}
const btn = (cls: string) => document.body.querySelector<HTMLButtonElement>(cls)!;

describe('fullStrikeConfirmText', () => {
  it('names the city count and the compact death figure', () => {
    const s = fullStrikeConfirmText(38, 41_000_000);
    expect(s).toContain('38');
    expect(s).toContain('41M');
  });
});

describe('target picker', () => {
  it('resolves null on Back', async () => {
    const { p } = setup();
    const r = p.pick(3);
    btn('.tp-back').click();
    expect(await r).toBeNull();
  });

  it('refuses a 4th site and ignores unknown sites', () => {
    const { p, click, setLayers } = setup();
    void p.pick(3);
    const ids = side.targets.slice(0, 4).map((s) => s.id);
    ids.forEach(click);
    click('nope');
    expect(document.body.querySelectorAll('.tp-site')).toHaveLength(3);
    expect(setLayers).toHaveBeenCalled();
  });

  it('lists only weapons in range', () => {
    const { p, click } = setup();
    void p.pick(3);
    click(side.targets[0]!.id);
    const opts = [...document.body.querySelectorAll<HTMLOptionElement>('.tp-weapon option')].map((o) => o.value);
    expect(opts).toContain('icbm');
    expect(opts).not.toContain('short');
  });

  it('confirms with the chosen picks and shows the estimate', async () => {
    const { p, click, estimate } = setup();
    const r = p.pick(3);
    click(side.targets[0]!.id);
    await new Promise((res) => setTimeout(res, 0));
    expect(estimate).toHaveBeenCalled();
    expect(document.body.textContent).toContain('single detonation, no overlap');
    btn('.tp-confirm').click();
    const picks = await r;
    expect(picks).toHaveLength(1);
    expect(picks![0]!.siteId).toBe(side.targets[0]!.id);
    expect(picks![0]!.burst).toBe(side.targets[0]!.burst);
  });

  it('labels same-kind weapons distinctly by range', () => {
    const at = side.targets[0]!.place.at;
    const two: CrisisSide = { ...side, weapons: [
      { id: 'a', kind: 'missile', maxRangeKm: 500, yields: [10], from: [at] },
      { id: 'b', kind: 'missile', maxRangeKm: 12000, yields: [10], from: [at] },
    ] };
    let click: (id: string) => void = () => {};
    const p = createTargetPicker({ side: two, estimate: async () => ({ deaths: 1 }), setLayers: () => {}, onSiteClick: (cb) => (click = cb) });
    document.body.append(p.el);
    void p.pick(3);
    click(two.targets[0]!.id);
    const labels = [...document.body.querySelectorAll('.tp-weapon option')].map((o) => o.textContent);
    expect(labels).toHaveLength(2);
    expect(new Set(labels).size).toBe(2);
    // Range first, short kind name, so a narrow select never hides the range; the full label is the title.
    expect(labels).toEqual(['500 km · Ballistic', '12,000 km · Ballistic']);
    const select = document.body.querySelector<HTMLSelectElement>('.tp-weapon')!;
    expect(select.title).toBe('Ballistic missile (up to 500 km)');
  });

  it('shows an explicit message when the estimate fails', async () => {
    const setLayers = vi.fn();
    let click: (id: string) => void = () => {};
    const p = createTargetPicker({ side, estimate: async () => { throw new Error('x'); }, setLayers, onSiteClick: (cb) => (click = cb) });
    document.body.append(p.el);
    void p.pick(3);
    click(side.targets[0]!.id);
    await new Promise((res) => setTimeout(res, 0));
    expect(document.body.querySelector('.tp-estimate')!.textContent).toContain('unavailable');
  });

  it('clears the layers on Confirm and on Back', async () => {
    const { p, click, setLayers } = setup();
    const r = p.pick(3);
    click(side.targets[0]!.id);
    btn('.tp-confirm').click();
    await r;
    expect(setLayers).toHaveBeenLastCalledWith([]);
    setLayers.mockClear();
    const r2 = p.pick(3);
    btn('.tp-back').click();
    await r2;
    expect(setLayers).toHaveBeenLastCalledWith([]);
  });

  it('cancel resolves null', async () => {
    const { p } = setup();
    const r = p.pick(3);
    p.cancel();
    expect(await r).toBeNull();
  });
});
