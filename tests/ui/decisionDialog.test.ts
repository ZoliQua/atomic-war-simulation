// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setLocale } from '../../src/i18n';
import type { Countdown } from '../../src/ui/countdown';
import { createDecisionDialog } from '../../src/ui/decision/decisionDialog';
import type { DecisionPoint, StrikePick } from '../../src/decision/types';

function fakeCountdown() {
  const tick = new Set<(r: number) => void>();
  const expire = new Set<() => void>();
  const c = {
    remaining: 0,
    start: vi.fn((s: number) => void (c.remaining = s)),
    pause: vi.fn(),
    resume: vi.fn(),
    cancel: vi.fn(),
    onTick: (cb: (r: number) => void) => (tick.add(cb), () => void tick.delete(cb)),
    onExpire: (cb: () => void) => (expire.add(cb), () => void expire.delete(cb)),
  };
  return {
    c: c as Countdown & typeof c,
    tick: (r: number) => {
      c.remaining = r;
      tick.forEach((f) => f(r));
    },
    fire: () => expire.forEach((f) => f()),
  };
}

const point = (levels: DecisionPoint['levels'] = [0, 1, 3, 5]): DecisionPoint => ({
  index: 0,
  t: 0,
  timeSec: 30,
  prompt: { en: 'What do you order?', de: 'Was ordnen Sie an?', hu: 'Mit rendel el?' },
  levels,
  incoming: 0,
});

function setup(over: Record<string, unknown> = {}) {
  const cd = fakeCountdown();
  const onDecide = vi.fn();
  const cue = vi.fn();
  const dlg = createDecisionDialog({
    countdown: cd.c,
    noLimit: () => false,
    onDecide,
    onPickTargets: async () => null,
    confirmFull: async () => true,
    cue,
    ...over,
  } as Parameters<typeof createDecisionDialog>[0]);
  document.body.append(dlg.el);
  return { cd, onDecide, cue, dlg };
}

const buttons = (el: HTMLElement) => [...el.querySelectorAll<HTMLButtonElement>('button.dd-level')];
const flush = () => new Promise((r) => setTimeout(r, 0));

afterEach(() => {
  setLocale('en');
  document.body.replaceChildren();
});

describe('decision dialog', () => {
  it('renders one button per level and cues once', () => {
    const { dlg, cue, cd } = setup();
    dlg.open(point());
    expect(buttons(dlg.el)).toHaveLength(4);
    expect(cue).toHaveBeenCalledTimes(1);
    expect(cd.c.start).toHaveBeenCalledWith(30);
    expect(dlg.isOpen).toBe(true);
  });

  it('hold decides level 0 once and closes', async () => {
    const { dlg, onDecide } = setup();
    dlg.open(point());
    buttons(dlg.el)[0]!.click();
    await flush();
    expect(onDecide).toHaveBeenCalledTimes(1);
    expect(onDecide).toHaveBeenCalledWith({ level: 0 });
    expect(dlg.isOpen).toBe(false);
  });

  it('limited with null returns to the dialog; with picks decides level 3', async () => {
    const picks = [{ siteId: 's' }] as unknown as StrikePick[];
    const results: (StrikePick[] | null)[] = [null, picks];
    const { dlg, onDecide } = setup({ onPickTargets: async () => results.shift() });
    dlg.open(point());
    const limited = buttons(dlg.el)[2]!;
    limited.click();
    await flush();
    expect(onDecide).not.toHaveBeenCalled();
    expect(dlg.isOpen).toBe(true);
    limited.click();
    await flush();
    expect(onDecide).toHaveBeenCalledWith({ level: 3, picks });
    expect(dlg.isOpen).toBe(false);
  });

  it('full asks for confirmation; false returns to the dialog', async () => {
    const answers = [false, true];
    const { dlg, onDecide } = setup({ confirmFull: async () => answers.shift() });
    dlg.open(point());
    const full = buttons(dlg.el)[3]!;
    full.click();
    await flush();
    expect(onDecide).not.toHaveBeenCalled();
    expect(dlg.isOpen).toBe(true);
    full.click();
    await flush();
    expect(onDecide).toHaveBeenCalledWith({ level: 5 });
  });

  it('expiry while picking decides hold and ignores the late resolution', async () => {
    let resolve!: (v: StrikePick[] | null) => void;
    const { dlg, onDecide, cd } = setup({ onPickTargets: () => new Promise((r) => (resolve = r)) });
    dlg.open(point());
    buttons(dlg.el)[2]!.click();
    cd.fire();
    expect(onDecide).toHaveBeenCalledTimes(1);
    expect(onDecide).toHaveBeenCalledWith({ level: 0 });
    expect(dlg.isOpen).toBe(false);
    resolve([{ siteId: 'x' }] as unknown as StrikePick[]);
    await flush();
    expect(onDecide).toHaveBeenCalledTimes(1);
  });

  it('relabel updates texts in place after a locale change', () => {
    const { dlg } = setup();
    dlg.open(point());
    const btn = buttons(dlg.el)[0]!;
    const before = btn.textContent;
    setLocale('de');
    dlg.relabel();
    expect(buttons(dlg.el)[0]).toBe(btn);
    expect(btn.textContent).not.toBe(before);
    expect(dlg.el.textContent).toContain('Was ordnen Sie an?');
  });

  it('shows the time left, and nothing without a limit', () => {
    const lim = setup();
    lim.dlg.open(point());
    lim.cd.tick(12);
    expect(lim.dlg.el.querySelector<HTMLElement>('.dd-time')!.hidden).toBe(false);
    expect(lim.dlg.el.querySelector('.dd-time')!.textContent).toContain('12');

    document.body.replaceChildren();
    const nl = setup({ noLimit: () => true });
    nl.dlg.open(point());
    expect(nl.cd.c.start).not.toHaveBeenCalled();
    expect(nl.dlg.el.querySelector<HTMLElement>('.dd-time')!.hidden).toBe(true);
    nl.cd.fire();
    expect(nl.onDecide).not.toHaveBeenCalled();
    expect(nl.dlg.isOpen).toBe(true);
  });

  it('without a time limit, the compact bar says that targets are being chosen', async () => {
    let resolve!: (v: StrikePick[] | null) => void;
    const { dlg } = setup({ noLimit: () => true, onPickTargets: () => new Promise((r) => (resolve = r)) });
    dlg.open(point());
    const time = dlg.el.querySelector<HTMLElement>('.dd-time')!;
    buttons(dlg.el)[2]!.click();
    expect(dlg.el.classList.contains('is-compact')).toBe(true);
    expect(time.hidden).toBe(false);
    expect(time.textContent).toBe('Choosing targets…');
    setLocale('hu');
    dlg.relabel();
    expect(time.textContent).not.toBe('Choosing targets…');
    expect(time.textContent!.length).toBeGreaterThan(0);
    resolve(null);
    await flush();
    expect(dlg.el.classList.contains('is-compact')).toBe(false);
    expect(time.hidden).toBe(true);
  });

  it('relabel updates the aria-label', () => {
    const { dlg } = setup();
    dlg.open(point());
    expect(dlg.el.getAttribute('aria-label')).toBe('Decision');
    setLocale('de');
    dlg.relabel();
    expect(dlg.el.getAttribute('aria-label')).not.toBe('Decision');
  });

  it('ask shows a yes/no confirmation in the dialog, waiting for the text first', async () => {
    let give!: (s: string) => void;
    const { dlg } = setup();
    dlg.open(point());
    const answer = dlg.ask(new Promise<string>((r) => (give = r)));
    const box = dlg.el.querySelector<HTMLElement>('.dd-confirm')!;
    const yes = box.querySelector<HTMLButtonElement>('.dd-yes')!;
    expect(box.hidden).toBe(false);
    expect(dlg.el.querySelector<HTMLElement>('.dd-levels')!.hidden).toBe(true);
    expect(yes.disabled).toBe(true);
    expect(box.textContent).toContain('Estimating');
    give('This strike also hits 12 cities.');
    await flush();
    expect(yes.disabled).toBe(false);
    expect(box.textContent).toContain('12 cities');
    yes.click();
    expect(await answer).toBe(true);
    expect(box.hidden).toBe(true);
    expect(dlg.el.querySelector<HTMLElement>('.dd-levels')!.hidden).toBe(false);

    const again = dlg.ask('text');
    dlg.el.querySelector<HTMLButtonElement>('.dd-no')!.click();
    expect(await again).toBe(false);
  });

  it('closing the dialog answers a pending ask with false', async () => {
    const { dlg } = setup();
    dlg.open(point());
    const answer = dlg.ask('text');
    dlg.close();
    expect(await answer).toBe(false);
    expect(dlg.el.querySelector<HTMLElement>('.dd-confirm')!.hidden).toBe(true);
  });
});
