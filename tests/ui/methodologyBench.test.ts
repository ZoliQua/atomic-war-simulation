// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { POPULATION_CASES, RADIUS_BENCHMARKS } from '../../src/data/benchmarks';
import { setLocale } from '../../src/i18n';
import { createMethodology } from '../../src/ui/methodology';

describe('methodology: new sections', () => {
  it('shows the population-of-the-year, health and published-study sections, with one table row per case', () => {
    for (const l of ['en', 'de', 'hu'] as const) {
      setLocale(l);
      const m = createMethodology();
      m.open();
      const rows = m.el.querySelectorAll('.md-bench tbody tr');
      expect(rows.length, l).toBe(RADIUS_BENCHMARKS.length + POPULATION_CASES.length);
      const text = m.el.textContent ?? '';
      expect(text, l).not.toMatch(/methodology\.(bench|period|health)\./);
      expect(m.el.querySelector('[data-bench="indiaPakistanDeaths"] td:nth-child(3)')!.textContent, l).toMatch(/\d/);
      m.close();
    }
    setLocale('en');
  });
});
