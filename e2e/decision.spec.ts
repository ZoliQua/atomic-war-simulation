import { expect, test } from './fixtures';

test('a Decision run starts after the notice and offers the first decision', async ({ app }) => {
  await app.goto('/');
  await app.getByRole('button', { name: 'Decision', exact: true }).click();
  const side = app.locator('.cp-side').first();
  await expect(side).toBeVisible();
  await side.click();
  // The notice before a crisis: continue.
  const enter = app.locator('.splash-enter:visible');
  if (await enter.count()) await enter.first().click();
  const dialog = app.locator('.dd');
  await expect(dialog).toBeVisible({ timeout: 45_000 });
  await expect(dialog.locator('.dd-level').first()).toBeVisible();
});

test('a shared Decision link replays the run up to its decisions', async ({ app }) => {
  await app.goto('/#c=false-alarm&side=usa&d=0');
  await expect(app.locator('.dd, .rv').first()).toBeVisible({ timeout: 45_000 });
});
