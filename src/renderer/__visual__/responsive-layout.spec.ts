import { expect, test } from '@playwright/test';
import { installVisualMock } from './mockElectron';

test('has no horizontal overflow', async ({ page }) => {
  await installVisualMock(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'App Template' })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );

  expect(overflow).toBe(false);
});
