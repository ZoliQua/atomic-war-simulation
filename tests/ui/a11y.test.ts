// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { setLocale } from '../../src/i18n';
import { applyDisplayPrefs, createDisplayPanel, loadDisplayPrefs } from '../../src/ui/displayPrefs';
import { ANNOUNCE_EVERY_MS, createLiveSummary } from '../../src/ui/liveSummary';

const store = (raw: string | null) => ({ getItem: () => raw });
const stats = (detonations: number) => ({ detonations, megatons: 1, deaths: detonations * 1000, injured: detonations * 500, affected: 0 });

describe('display settings', () => {
  it('start from the system settings and prefer saved values', () => {
    const sys = (q: string) => q.includes('reduced-motion') || q.includes('contrast: more');
    expect(loadDisplayPrefs(store(null), sys)).toEqual({ reducedMotion: true, highContrast: true });
    expect(loadDisplayPrefs(store('{"reducedMotion":false}'), sys)).toEqual({ reducedMotion: false, highContrast: true });
    expect(loadDisplayPrefs(store('not json'), () => false)).toEqual({ reducedMotion: false, highContrast: false });
  });

  it('apply as root classes and follow the switches', () => {
    setLocale('en');
    const root = document.createElement('div');
    applyDisplayPrefs(root, { reducedMotion: true, highContrast: false });
    expect(root.className).toBe('is-reduced-motion');
    const p = createDisplayPanel(root, { reducedMotion: false, highContrast: false });
    const hc = p.el.querySelector<HTMLInputElement>('[data-pref=highContrast]')!;
    hc.checked = true;
    hc.dispatchEvent(new Event('change'));
    expect(root.classList.contains('is-high-contrast')).toBe(true);
    expect(root.classList.contains('is-reduced-motion')).toBe(false);
    expect(p.prefs.highContrast).toBe(true);
  });
});

describe('screen-reader summary', () => {
  it('speaks on new detonations at most every few seconds, and on pause', () => {
    setLocale('en');
    const s = createLiveSummary();
    expect(s.el.getAttribute('aria-live')).toBe('polite');
    s.update(stats(0), true, 0);
    expect(s.el.textContent).toBe('');
    s.update(stats(1), true, 100);
    expect(s.el.textContent).toBe('Detonations: 1. Estimated deaths: 1K. Estimated injured: 500.');
    s.update(stats(2), true, 100 + ANNOUNCE_EVERY_MS / 2);
    expect(s.el.textContent).toMatch(/^Detonations: 1\./);
    s.update(stats(3), false, 100 + ANNOUNCE_EVERY_MS / 2 + 16);
    expect(s.el.textContent).toMatch(/^Detonations: 3\./);
  });
});
