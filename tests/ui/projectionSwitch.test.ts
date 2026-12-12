// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { setLocale } from '../../src/i18n';
import { createProjectionSwitch, readProjection, writeProjection } from '../../src/ui/projectionSwitch';

afterEach(() => setLocale('en'));

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe('projection switch', () => {
  it('defaults to the flat map and remembers the choice', () => {
    const s = memoryStorage();
    expect(readProjection(s)).toBe('map');
    writeProjection('globe', s);
    expect(readProjection(s)).toBe('globe');
    s.setItem('aws.projection', 'nonsense');
    expect(readProjection(s)).toBe('map');
  });

  it('marks the active projection and reports only real changes', () => {
    const changes: string[] = [];
    const sw = createProjectionSwitch('map', (p) => changes.push(p));
    const [mapBtn, globeBtn] = [...sw.el.querySelectorAll('button')];
    expect(mapBtn!.getAttribute('aria-pressed')).toBe('true');
    mapBtn!.click();
    globeBtn!.click();
    expect(changes).toEqual(['globe']);
    expect(globeBtn!.classList.contains('is-active')).toBe(true);
    expect(mapBtn!.getAttribute('aria-pressed')).toBe('false');
  });

  it('is labelled in every locale', () => {
    const sw = createProjectionSwitch('map', () => {});
    expect(sw.el.textContent).toBe('MapGlobe');
    setLocale('hu');
    sw.relabel();
    expect(sw.el.textContent).toBe('TérképFöldgömb');
    setLocale('de');
    sw.relabel();
    expect(sw.el.textContent).toBe('KarteGlobus');
  });
});
