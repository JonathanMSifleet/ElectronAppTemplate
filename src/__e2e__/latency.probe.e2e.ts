import { expect, test } from '@playwright/test';
import { APP_INFO_FIXTURE, installElectronMock } from './helpers';

test('counter click paints within the probe budget', async ({ page }) => {
  await installElectronMock(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: APP_INFO_FIXTURE.name })).toBeVisible();
  const button = page.getByRole('button', { name: 'Count: 0' });
  await expect(button).toBeVisible();
  const latencyMs = await page.evaluate(async () => {
    const target = document.querySelector('button');
    if (target === null) {
      throw new Error('Button not found');
    }
    const startedAt = performance.now();
    target.click();
    await new Promise<void>(resolve => {
      requestAnimationFrame(() => resolve());
    });

    return performance.now() - startedAt;
  });

  expect(latencyMs).toBeLessThan(1_000);
});
