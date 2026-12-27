import { expect, stat, test } from './fixtures';

test('the default scenario loads and its timeline plays', async ({ app }) => {
  await app.goto('/');
  await expect(app.locator('.sp-item.is-loaded')).toContainText('India');
  await expect(app.locator('canvas').first()).toBeVisible();
  await expect.poll(() => app.locator('.tl-cur').innerText()).not.toBe('T+00:00:00');
});

test('a link at the end shows every warhead counted', async ({ app }) => {
  await app.goto('/#s=india-pakistan&t=172800');
  // The counters count up to their values; under a loaded CI machine that takes a while.
  await expect.poll(() => stat(app, 'Detonations'), { timeout: 45_000 }).toBe('250');
  await expect.poll(() => stat(app, 'Total yield'), { timeout: 45_000 }).toBe('12 Mt');
});

test('switching the language relabels the interface', async ({ app }) => {
  await app.goto('/');
  await app.locator('.tb-lang-btn[lang=hu]').click();
  await expect(app.locator('html')).toHaveAttribute('lang', 'hu');
  await expect(app.locator('.st .pn-heading')).toHaveText(/élő adatok/i);
  await app.locator('.tb-lang-btn[lang=de]').click();
  await expect(app.locator('.st .pn-heading')).toHaveText(/live-daten/i);
});

test('a modified version shows the comparison with the original', async ({ app }) => {
  await app.goto('/#s=india-pakistan&t=172800&n.india=50');
  const cmp = app.locator('.cmp');
  await expect(cmp).toBeVisible();
  await expect(cmp).toContainText('Compared with the original');
  await expect.poll(() => stat(app, 'Detonations')).toBe('190');
});

test('the methodology window opens and closes', async ({ app }) => {
  await app.goto('/');
  await app.getByRole('button', { name: 'Methodology' }).click();
  const dialog = app.getByRole('dialog');
  await expect(dialog).toContainText('Global effects');
  await app.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});
