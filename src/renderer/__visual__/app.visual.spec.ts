import { expect, test } from '@playwright/test';
import { installVisualMock } from './mockElectron';

test('home view', async ({ page }) => {
  await installVisualMock(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'App Template' })).toBeVisible();
  await expect(page).toHaveScreenshot('home-view.png', { animations: 'disabled' });
});
