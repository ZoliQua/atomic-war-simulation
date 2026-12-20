// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { setLocale } from '../../src/i18n';
import { createMobileNav } from '../../src/ui/mobileNav';

describe('mobile nav', () => {
  it('starts on the map and marks the root with the open panel', () => {
    const root = document.createElement('div');
    const nav = createMobileNav(root);
    expect(nav.panel).toBe('map');
    expect(root.dataset.mpanel).toBe('map');
    nav.show('right');
    expect(root.dataset.mpanel).toBe('right');
    const pressed = [...nav.el.querySelectorAll('button')].map((b) => b.getAttribute('aria-pressed'));
    expect(pressed).toEqual(['false', 'false', 'true']);
  });

  it('a second tap on an open panel goes back to the map', () => {
    const root = document.createElement('div');
    const nav = createMobileNav(root);
    const left = nav.el.querySelector<HTMLButtonElement>('[data-panel=left]')!;
    left.click();
    expect(nav.panel).toBe('left');
    left.click();
    expect(nav.panel).toBe('map');
  });

  it('names the left panel after the mode, and can cue it', () => {
    setLocale('en');
    const nav = createMobileNav(document.createElement('div'));
    const left = nav.el.querySelector('[data-panel=left]')!;
    nav.relabel('playback');
    expect(left.textContent).toBe('Scenarios');
    nav.relabel('decision');
    expect(left.textContent).toBe('Crisis');
    nav.attention(true);
    expect(left.classList.contains('is-attention')).toBe(true);
    nav.attention(false);
    expect(left.classList.contains('is-attention')).toBe(false);
  });
});
