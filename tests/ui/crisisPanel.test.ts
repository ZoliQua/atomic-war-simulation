// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CRISES } from '../../src/decision/crises';
import { createCrisisPanel, resetDecisionWarning } from '../../src/ui/decision/crisisPanel';

const flush = () => new Promise((r) => setTimeout(r, 0));
afterEach(() => {
  document.body.replaceChildren();
  resetDecisionWarning();
});

describe('crisis panel', () => {
  it('has one button per crisis and side', () => {
    const p = createCrisisPanel({ onStart: () => {} });
    expect(p.el.querySelectorAll('button.cp-side')).toHaveLength(CRISES.length * 2);
  });

  it('shows the warning on the first start only', async () => {
    const onStart = vi.fn();
    const p = createCrisisPanel({ onStart });
    document.body.append(p.el);
    const btn = p.el.querySelector<HTMLButtonElement>('button.cp-side')!;
    btn.click();
    expect(onStart).not.toHaveBeenCalled();
    document.body.querySelector<HTMLButtonElement>('.splash-enter')!.click();
    await flush();
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(document.body.querySelector('.splash')).toBeNull();
    btn.click();
    await flush();
    expect(onStart).toHaveBeenCalledTimes(2);
    expect(document.body.querySelector('.splash')).toBeNull();
  });

  it('offers "End this crisis" only while a crisis runs; it calls onStop', () => {
    const onStop = vi.fn();
    const p = createCrisisPanel({ onStart: () => {}, onStop });
    const stop = p.el.querySelector<HTMLButtonElement>('button.cp-stop')!;
    expect(stop.hidden).toBe(true);
    p.setRunning(CRISES[1]!.id);
    expect(stop.hidden).toBe(false);
    expect(stop.textContent).toBe('End this crisis');
    stop.click();
    expect(onStop).toHaveBeenCalledTimes(1);
    p.setRunning(null);
    expect(stop.hidden).toBe(true);
  });

  it('setRunning disables the sides', () => {
    const p = createCrisisPanel({ onStart: () => {} });
    p.setRunning(CRISES[0]!.id);
    expect(p.el.querySelector<HTMLButtonElement>('button.cp-side')!.disabled).toBe(true);
    p.setRunning(null);
    expect(p.el.querySelector<HTMLButtonElement>('button.cp-side')!.disabled).toBe(false);
  });
});
