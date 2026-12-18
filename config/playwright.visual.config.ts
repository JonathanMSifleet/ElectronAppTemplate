import { defineConfig, devices } from '@playwright/test';

/**
 * Window sizes covered by the layout assertions in
 * `src/renderer/__visual__/responsive-layout.spec.ts`. Screenshot baselines are
 * recorded once, at 1600x900; the extremes only need the layout properties to
 * hold (no horizontal overflow, no overlapping content), which is cheaper and
 * far less brittle than a 5120px-wide reference image.
 */
const LAYOUT_VIEWPORTS = [
  { name: '1024x720', width: 1024, height: 720 },
  { name: '1280x800', width: 1280, height: 800 },
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '2560x1440', width: 2560, height: 1440 },
  { name: '3840x2160', width: 3840, height: 2160 },
  { name: '5120x1440-ultrawide', width: 5120, height: 1440 },
];

export default defineConfig({
  testDir: '../src/renderer/__visual__',
  fullyParallel: true,
  reporter: 'list',
  timeout: 30_000,
  expect: {
    timeout: 8_000,
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.02,
    },
  },
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1600, height: 900 },
        colorScheme: 'dark',
      },
    },
    ...LAYOUT_VIEWPORTS.map(viewport => ({
      name: `layout-${viewport.name}`,
      testMatch: /responsive-layout\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: viewport.width, height: viewport.height },
        colorScheme: 'dark',
      },
    })),
  ],
  webServer: {
    command: 'yarn vite --config config/vite.visual.config.ts',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
