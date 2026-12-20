// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { setLocale } from '../../src/i18n';
import { createGlobalPanel } from '../../src/ui/globalPanel';

describe('global effects panel', () => {
  it('is hidden before any detonation, then shows pending, the figures with ranges, or the no-effect note', () => {
    setLocale('en');
    const p = createGlobalPanel({ onMap: () => {} });
    p.update(null, true);
    expect(p.el.hidden).toBe(true);
    p.update(null);
    expect(p.el.hidden).toBe(false);
    expect(p.el.querySelector('.gl-status')!.textContent).toMatch(/casualty estimate/);
    p.update(30e6);
    expect(p.el.querySelector<HTMLElement>('.gl-body')!.hidden).toBe(false);
    const ranges = [...p.el.querySelectorAll('.gl-r')].map((r) => r.textContent);
    expect(ranges).toHaveLength(3);
    ranges.forEach((r) => expect(r).toMatch(/^range .+ to .+$/));
    p.update(1000);
    expect(p.el.querySelector<HTMLElement>('.gl-body')!.hidden).toBe(true);
    expect(p.el.querySelector('.gl-status')!.textContent).toMatch(/too little smoke/);
  });

  it('reports the map state: toggle, estimate and year', () => {
    setLocale('en');
    const onMap = vi.fn();
    const p = createGlobalPanel({ onMap });
    p.update(30e6);
    const controls = p.el.querySelector<HTMLElement>('.gl-controls')!;
    expect(controls.hidden).toBe(true);
    p.el.querySelector<HTMLButtonElement>('.gl-map')!.click();
    expect(controls.hidden).toBe(false);
    p.el.querySelector<HTMLButtonElement>('[data-estimate=low]')!.click();
    const year = p.el.querySelector<HTMLInputElement>('.gl-year')!;
    year.value = '5';
    year.dispatchEvent(new Event('input'));
    expect(onMap).toHaveBeenLastCalledWith({ on: true, estimate: 'low', years: 5 });
    expect(p.el.querySelector('.gl-year-v')!.textContent).toMatch(/^Year 5: global mean −[\d.]+ °C \(low estimate\)$/);
  });
});
