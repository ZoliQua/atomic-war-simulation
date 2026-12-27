// Stand-ins for the generated data (public/data is gitignored): an empty population index (so every casualty
// figure is 0 but every warhead is still drawn and counted), one land polygon, and the test city list.
import { readFileSync } from 'node:fs';
import { test as base, expect, type Page } from '@playwright/test';

const cities = readFileSync(new URL('../tests/fixtures/cities.json', import.meta.url), 'utf8');
const land = JSON.stringify({
  type: 'FeatureCollection',
  features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[60, 5], [95, 5], [95, 40], [60, 40], [60, 5]]] } }],
});
const empty = JSON.stringify({ type: 'FeatureCollection', features: [] });
const popIndex = JSON.stringify({ cellDeg: 1 / 120, tileDeg: 5, tiles: [], total: 0, source: 'e2e fixture' });

export async function serveFixtures(page: Page): Promise<void> {
  await page.route((url) => url.pathname.startsWith('/data/'), async (route) => {
    const path = new URL(route.request().url()).pathname;
    const json = (body: string) => route.fulfill({ status: 200, contentType: 'application/json', body });
    if (path.endsWith('/basemap/cities.json')) return json(cities);
    if (path.endsWith('/basemap/land-50m.json') || path.endsWith('/basemap/land-10m.json')) return json(land);
    if (path.includes('/basemap/')) return json(empty);
    if (path.endsWith('/pop/index.json')) return json(popIndex);
    return route.fulfill({ status: 404, body: '' });
  });
}

/** A page with the fixtures served, English, and the first-visit notice already seen. */
export const test = base.extend<{ app: Page }>({
  app: async ({ page }, use) => {
    await serveFixtures(page);
    await page.addInitScript(() => {
      localStorage.setItem('aws.seenSplash', '1');
      localStorage.setItem('aws.locale', 'en');
    });
    await use(page);
  },
});
export { expect };

/** The value next to a counter label in the Live data panel. */
export async function stat(page: Page, label: string): Promise<string> {
  const row = page.locator('.st-row', { has: page.locator('.st-k', { hasText: label }) });
  return (await row.locator('.st-v').innerText()).trim();
}
