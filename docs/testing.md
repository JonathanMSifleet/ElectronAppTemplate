# Testing

Jest runs the unit/integration suite; Playwright covers end-to-end and visual checks.

## Jest

- Config: `config/jest.config.js` (ts-jest, `jsdom` for renderer/preload/shared tests, `node`
  for main-process tests). Test files match `**/*.test.ts?(x)`.
- Compiler options: `config/tsconfig.jest.json` is a standalone project (not inheriting the root
  editor tsconfig). It targets ES2022, uses CommonJS for Jest, enables `isolatedModules` so an
  in-flight type error in an unrelated file cannot block the suite, and maps the `@renderer` and
  `@features/renderer-views` aliases. Update this project when a test needs a newer language
  feature, not the root one.
- Setup: `src/setupTests.ts` (Testing Library + `jest-dom`, fail-on-console). Mocks live in
  `src/__mocks__/`; CSS is mapped to `identity-obj-proxy`, assets to `fileMock.js`.

### Coverage policy

- 80% branches/functions/lines/statements, globally **and** for each covered file.
  Do not lower the thresholds in `coverageThreshold`.
- Barrel files (`src/index.ts`, `src/shared/index.ts`, `src/renderer/components/index.ts`) are
  excluded — only keep the exclusion while they contain no runtime logic.
- Electron/Vite wiring is excluded: `src/main/index.ts`, `src/main/window.ts` and
  `src/renderer/index.tsx`. The view registry, visual specs, e2e specs and `src/setupTests.ts`
  are also excluded.
- Never add a new non-barrel exclusion to hit the target. Write tests instead.
- Every new source file ships with a `.test.ts(x)` next to it.

## Playwright

| Suite | File | Notes |
| --- | --- | --- |
| App smoke/E2E | `src/__e2e__/app.e2e.ts` | `yarn test:e2e:app` |
| Profiling report | `src/__e2e__/profiling.e2e.ts` | Writes `logs/profiling-e2e-<stamp>.json` |
| Latency probe | `src/__e2e__/latency.probe.e2e.ts` | Manual, excluded from `yarn test:e2e` |
| Visual | `src/renderer/__visual__` | `yarn test:screenshot`, needs `test:screenshot:install` once |

Configs: `config/playwright.e2e.config.ts`, `config/playwright.visual.config.ts`.

### Parallelism

- Both configs use `fullyParallel: true`. E2E tests are safe to parallelise because every test
  installs its own mocked IPC bridge and gets a fresh browser context.
- Workers default to every logical core locally (100%) and 4 on CI. Override with `PW_WORKERS`,
  e.g. `PW_WORKERS=8 yarn test:e2e:app`.
- `profiling.e2e.ts` runs in the `chromium-profiling` project with `workers: 1` and
  `fullyParallel: false`: its report is process-local and folded into a single file by
  `test.afterAll`. Never move it into the parallel `chromium` project.
- `latency.probe.e2e.ts` lives in `chromium-latency` and is excluded from `yarn test:e2e`
  because it is a manual measurement.

### Sharding

`yarn test:e2e:shards` (`scripts/run-e2e-shards.cjs`) splits `chromium` across concurrent
Playwright processes, so one machine can use every core on separate worker pools:

| Env | Default | Meaning |
| --- | --- | --- |
| `SHARDS` | 4 | Playwright processes for the app suite |
| `PW_WORKERS` | `cores / SHARDS` | Workers inside each shard |
| `NO_PROFILING` | unset | `1` skips the single-worker profiling job |

Rules the runner enforces, and that any manual sharding must copy:

- Start one preview server and export `PW_SKIP_WEBSERVER=1`; concurrent `webServer` blocks would
  race for port 4173.
- Give each process its own `--output=test-results/shard-N`. Every process recreates its output
  directory on startup, so a shared `test-results/` makes shards delete each other's
  `.playwright-artifacts-*` folders and crash with `ENOENT`.
- Never shard `chromium-profiling`: the report must come from a single process.

## Pre-commit

`.husky/pre-commit` runs `agents:check`, `lint:fix`, `test:coverage` and `test:screenshot`.
Never commit with `--no-verify`; fix the failing check instead. The steps stay sequential on
purpose: `lint:fix` writes files that the test steps then read, and Jest plus Playwright both
saturate every core, so overlapping them only makes the runs slower and flakier.

## Visual baselines

`yarn test:screenshot:update` records baselines in
`src/renderer/__visual__/app.visual.spec.ts-snapshots/`. Baselines are platform-specific; run
the update on the platform you intend to verify.
