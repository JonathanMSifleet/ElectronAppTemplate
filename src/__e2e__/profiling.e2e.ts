import * as fs from 'node:fs';
import * as path from 'node:path';
import { expect, test } from '@playwright/test';
import { APP_INFO_FIXTURE, installElectronMock } from './helpers';

interface FeatureSample {
  name: string;
  durationMs: number;
}

const samples: FeatureSample[] = [];

test.afterAll(() => {
  const reportDir = path.join(process.cwd(), 'logs');
  fs.mkdirSync(reportDir, { recursive: true });
  const reportPath = path.join(reportDir, `profiling-e2e-${Date.now()}.json`);
  fs.writeFileSync(
    reportPath,
    JSON.stringify({ generatedAt: new Date().toISOString(), samples }, null, 2)
  );
});

test('home view renders within budget', async ({ page }) => {
  await installElectronMock(page);
  const startedAt = Date.now();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: APP_INFO_FIXTURE.name })).toBeVisible();
  const durationMs = Date.now() - startedAt;
  samples.push({ name: 'home', durationMs });
  expect(durationMs).toBeLessThan(10_000);
});
