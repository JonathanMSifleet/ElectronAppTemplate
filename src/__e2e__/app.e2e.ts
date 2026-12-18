import { expect, test } from '@playwright/test';
import { APP_INFO_FIXTURE, installElectronMock } from './helpers';

test.beforeEach(async ({ page }) => {
  await installElectronMock(page);
  await page.goto('/');
});

test('renders the starter home view', async ({ page }) => {
  await expect(page.getByRole('heading', { name: APP_INFO_FIXTURE.name })).toBeVisible();
  await expect(page.getByText(`Version ${APP_INFO_FIXTURE.version}`)).toBeVisible();
});

test('increments the counter', async ({ page }) => {
  const button = page.getByRole('button', { name: 'Count: 0' });
  await expect(button).toBeVisible();
  await button.click();
  await expect(page.getByRole('button', { name: 'Count: 1' })).toBeVisible();
});
