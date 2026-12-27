import { expect, stat, test } from './fixtures';

// window.print is stubbed: the report stays mounted (no afterprint), so it can be checked under print media.
test('the Report button prints the scenario, its figures and the sources', async ({ app }) => {
  await app.addInitScript(() => {
    window.print = () => {
      document.documentElement.dataset.printed = '1';
    };
  });
  await app.goto('/#s=cuba-1962&t=43200');
  await expect.poll(() => stat(app, 'Detonations')).not.toBe('0');
  await app.getByRole('button', { name: 'Report' }).click();
  await expect(app.locator('html')).toHaveAttribute('data-printed', '1');
  await app.emulateMedia({ media: 'print' });
  const report = app.locator('.print-report .report');
  await expect(report).toBeVisible();
  await expect(report.locator('.rp-title')).toHaveText('Cuba, October 1962');
  await expect(report).toContainText('Sources of the scenario');
  await expect(report).toContainText('#s=cuba-1962');
  await expect(app.locator('.topbar')).toBeHidden();
});

test('the Report button reports a Decision run', async ({ app }) => {
  await app.addInitScript(() => {
    window.print = () => {};
  });
  await app.goto('/#c=false-alarm&side=usa&d=0');
  await expect(app.locator('.dd, .rv').first()).toBeVisible({ timeout: 45_000 });
  await app.getByRole('button', { name: 'Report' }).click();
  await expect(app.locator('.print-report .report')).toContainText('Decision mode');
  await expect(app.locator('.print-report .report')).toContainText('Decision 1:');
});
