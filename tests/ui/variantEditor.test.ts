// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { getScenario } from '../../src/scenarios';
import { DEFAULT_VARIANT } from '../../src/scenarios/variant';
import { createVariantEditor } from '../../src/ui/variantEditor';

const ip = getScenario('india-pakistan')!;

function change(el: HTMLSelectElement, value: string): void {
  el.value = value;
  el.dispatchEvent(new Event('change'));
}

describe('variant editor', () => {
  it('is hidden without a scenario and lists one share row per actor', () => {
    const ed = createVariantEditor({ onApply: () => {} });
    expect(ed.el.hidden).toBe(true);
    ed.setScenario(ip, DEFAULT_VARIANT);
    expect(ed.el.hidden).toBe(false);
    // One select per actor plus yield, burst, wind and shelter.
    expect(ed.el.querySelectorAll('select')).toHaveLength(ip.actors.length + 4);
  });

  it('applies only a changed variant, normalized to the scenario', () => {
    const onApply = vi.fn();
    const ed = createVariantEditor({ onApply });
    ed.setScenario(ip, DEFAULT_VARIANT);
    const [apply, reset] = [...ed.el.querySelectorAll('button')];
    expect(apply!.disabled).toBe(true);
    expect(reset!.disabled).toBe(true);
    const selects = [...ed.el.querySelectorAll('select')];
    change(selects[0]!, '50');
    change(selects[ip.actors.length]!, '25');
    expect(apply!.disabled).toBe(false);
    apply!.click();
    expect(onApply).toHaveBeenCalledWith({ share: { [ip.actors[0]!.id]: 50 }, yieldPct: 25, burst: 'keep', windDeg: null });
  });

  it('shows that a modified version is on screen and resets to the original', () => {
    const onApply = vi.fn();
    const ed = createVariantEditor({ onApply });
    ed.setScenario(ip, { ...DEFAULT_VARIANT, yieldPct: 50 });
    const status = ed.el.querySelector<HTMLElement>('.ve-status')!;
    expect(status.hidden).toBe(false);
    const reset = ed.el.querySelectorAll('button')[1]!;
    reset.click();
    expect(onApply).toHaveBeenCalledWith(DEFAULT_VARIANT);
  });
});
