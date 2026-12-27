import { expect, test } from './fixtures';

test('the Display settings apply and persist across a reload', async ({ app }) => {
  await app.goto('/');
  const hc = app.locator('[data-pref=highContrast]');
  await hc.check({ force: true });
  await expect(app.locator('#app')).toHaveClass(/is-high-contrast/);
  await app.reload();
  await expect(app.locator('#app')).toHaveClass(/is-high-contrast/);
});

test('the map has a text label and the counters are summarised for screen readers', async ({ app }) => {
  await app.goto('/#s=india-pakistan&t=172800');
  await expect(app.locator('.map')).toHaveAttribute('aria-label', /Live data/);
  await app.keyboard.press('Space');
  await expect(app.locator('.sr-only[aria-live=polite]')).toHaveText(/^Detonations: 250\./);
});
