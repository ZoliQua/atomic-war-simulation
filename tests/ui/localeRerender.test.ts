// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Player } from '../../src/player';
import { setLocale } from '../../src/i18n';
import { bindLocaleRerender } from '../../src/ui/app';

describe('bindLocaleRerender', () => {
  afterEach(() => setLocale('en'));

  it('re-renders at the current t on a locale change without seeking or pausing', () => {
    const p = new Player(3600);
    p.play();
    p.step(1); // t = 60
    const seek = vi.spyOn(p, 'seek');
    const pause = vi.spyOn(p, 'pause');
    const render = vi.fn();
    bindLocaleRerender(p, render);

    setLocale('hu');

    expect(render).toHaveBeenCalledTimes(1);
    expect(render).toHaveBeenCalledWith(60);
    expect(seek).not.toHaveBeenCalled();
    expect(pause).not.toHaveBeenCalled();
    expect(p.playing).toBe(true);
    expect(p.t).toBe(60);
  });

  it('time keeps advancing after the switch and later switches use the new t', () => {
    const p = new Player(3600);
    p.play();
    const render = vi.fn();
    bindLocaleRerender(p, render);
    setLocale('de');
    p.step(1);
    p.step(1);
    expect(p.t).toBe(120);
    setLocale('hu');
    expect(render).toHaveBeenLastCalledWith(120);
    expect(p.playing).toBe(true);
  });

  it('returns an unsubscribe', () => {
    const p = new Player(3600);
    const render = vi.fn();
    const off = bindLocaleRerender(p, render);
    off();
    setLocale('de');
    expect(render).not.toHaveBeenCalled();
  });
});
