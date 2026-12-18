import { defineConfig, devices } from '@playwright/test';

const isCI = Boolean(process.env.CI);

/**
 * Playwright defaults to `logical cores / 2` workers. This suite is dominated by
 * per-test app boot and render work, so it uses every logical core by default.
 * Override with PW_WORKERS (the shard runner sets one pool per shard).
 */
const workers = process.env.PW_WORKERS ? Number(process.env.PW_WORKERS) : isCI ? 4 : '100%';

// `scripts/run-e2e-shards.cjs` starts a single preview server and then runs several
// Playwright processes against it; concurrent `webServer` blocks would race.
const skipWebServer = Boolean(process.env.PW_SKIP_WEBSERVER);

const chromiumUse = {
  ...devices['Desktop Chrome'],
  viewport: { width: 1600, height: 900 },
  colorScheme: 'dark' as const,
};

export default defineConfig({
  testDir: '../src/__e2e__',
  testMatch: '**/*.e2e.ts',
  // Every test gets a fresh context plus a mocked IPC bridge, so tests are
  // isolated and can run in parallel instead of serially within one file.
  fullyParallel: true,
  workers,
  reporter: 'list',
  timeout: 60_000,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
    bypassCSP: true,
  },
  projects: [
    {
      name: 'chromium',
      // The profiling suite keeps its own single-worker project so its report is
      // not split across workers. The latency probe stays out of the defaults.
      testIgnore: [/profiling\.e2e\.ts/, /latency\.probe\.e2e\.ts/],
      use: chromiumUse,
    },
    {
      name: 'chromium-profiling',
      testMatch: /profiling\.e2e\.ts/,
      fullyParallel: false,
      workers: 1,
      use: chromiumUse,
    },
    {
      name: 'chromium-latency',
      testMatch: /latency\.probe\.e2e\.ts/,
      fullyParallel: false,
      workers: 1,
      use: chromiumUse,
    },
  ],
  webServer: skipWebServer
    ? undefined
    : {
        command:
          'yarn vite build --config config/vite.visual.config.ts && yarn vite preview --config config/vite.visual.config.ts',
        url: 'http://127.0.0.1:4173',
        reuseExistingServer: !isCI,
        timeout: 120_000,
      },
});
