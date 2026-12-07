// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Player } from '../../src/player';
import { createTimelineBar, type TimelineBar } from '../../src/ui/timelineBar';

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  HTMLCanvasElement.prototype.getContext = (() => null) as unknown as HTMLCanvasElement['getContext'];
});

const fakePlayer = () => ({ t: 300, playing: false, speed: 1, toggle: vi.fn(), seek: vi.fn(), setSpeed: vi.fn() });

let bar: TimelineBar | null = null;
afterEach(() => {
  bar?.destroy();
  bar = null;
});

const key = (k: string, code = k) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, code, bubbles: true }));

describe('timeline keyboard shortcuts', () => {
  it('do nothing while a modal dialog blocks them', () => {
    let blocked = true;
    bar = createTimelineBar({ isBlocked: () => blocked });
    const p = fakePlayer();
    bar.setScenario(p as unknown as Player, 3600, []);
    key(' ', 'Space');
    key('ArrowRight');
    key('n');
    expect(p.toggle).not.toHaveBeenCalled();
    expect(p.seek).not.toHaveBeenCalled();
    blocked = false;
    key(' ', 'Space');
    key('ArrowRight');
    expect(p.toggle).toHaveBeenCalledTimes(1);
    expect(p.seek).toHaveBeenCalledWith(360);
  });

  it('Restart seeks to 0 and reports it (the app hands the camera back)', () => {
    const onRestart = vi.fn();
    bar = createTimelineBar({ onRestart });
    const p = fakePlayer();
    bar.setScenario(p as unknown as Player, 3600, []);
    bar.el.querySelector<HTMLButtonElement>('.tl-restart')!.click();
    expect(p.seek).toHaveBeenCalledWith(0);
    expect(onRestart).toHaveBeenCalledTimes(1);
  });
});
