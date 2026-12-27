// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { setLocale } from '../../src/i18n';
import { createHealthPanel } from '../../src/ui/healthPanel';

const names: Record<string, string> = { USA: 'United States', RUS: 'Russia', DEU: 'Germany', FRA: 'France' };
const row = (iso: string | null, injured: number) => ({ iso, deaths: injured / 2, injured, severePop: injured, moderatePop: injured * 2 });

describe('health panel', () => {
  it('is hidden before any detonation, then shows pending, the figures, or the empty note', () => {
    setLocale('en');
    const p = createHealthPanel({ countryName: (iso) => names[iso] ?? iso });
    p.update(null, undefined, true);
    expect(p.el.hidden).toBe(true);
    p.update(null, undefined);
    expect(p.el.hidden).toBe(false);
    expect(p.el.querySelector('.gl-status')!.textContent).toMatch(/casualty estimate/);
    expect(p.current).toBeNull();
    p.update([row(null, 0)], undefined);
    expect(p.el.querySelector<HTMLElement>('.gl-body')!.hidden).toBe(true);
    expect(p.el.querySelector('.gl-status')!.textContent).toMatch(/No populated area/);
  });

  it('lists at most three countries, most injured first, with injured per remaining bed and a range', () => {
    setLocale('en');
    const p = createHealthPanel({ countryName: (iso) => names[iso] ?? iso });
    p.update([row('RUS', 2e6), row('USA', 5e6), row('DEU', 1e5), row('FRA', 1e6), row(null, 9e6)], undefined);
    const rows = [...p.el.querySelectorAll('.hl-countries .gl-row')];
    expect(rows.map((r) => r.querySelector('.gl-k')!.textContent)).toEqual(['United States', 'Russia', 'France']);
    expect(rows[0]!.querySelector('.gl-r')!.textContent).toMatch(/^range .+ to .+$/);
    expect(p.current!.countries).toHaveLength(4);
    setLocale('hu');
    p.relabel();
    expect(p.el.querySelector('.pn-heading')!.textContent).toBe('Egészségügy és épületek (becslés)');
    setLocale('en');
  });
});
