import { expect, test } from './fixtures';

test('on a phone the map fills the screen and the panels open from the tab bar', async ({ app }) => {
  await app.goto('/');
  const nav = app.locator('.mobile-nav');
  await expect(nav).toBeVisible();
  await expect(app.locator('#app')).toHaveAttribute('data-mpanel', 'map');
  await nav.locator('.mn-btn[data-panel=right]').click();
  await expect(app.locator('#app')).toHaveAttribute('data-mpanel', 'right');
  await expect(app.locator('.panel-right')).toBeVisible();
  await nav.locator('.mn-btn[data-panel=right]').click();
  await expect(app.locator('#app')).toHaveAttribute('data-mpanel', 'map');
});
