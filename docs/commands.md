# Commands

## Verify before finishing a task

```bash
yarn lint            # Biome + underscore-props check + type checks + knip
yarn test:coverage   # Jest with 80% coverage thresholds
```

## Development

| Command | Purpose |
| --- | --- |
| `yarn start` | electron-vite dev server |
| `yarn start:profile` | dev run with profiling enabled |
| `yarn build` | electron-vite production bundle in `out/` |
| `yarn build:dist` | Windows NSIS installer in `dist/` (see the `windows-release` skill) |

## Quality

| Command | Purpose |
| --- | --- |
| `yarn lint` | `biome check` on `src`, `check-underscored-props.cjs`, `check-types` and `knip` |
| `yarn lint:fix` | Format/organize imports, then Biome lint `--write --unsafe` |
| `yarn lint:ci` | Same as lint but zero tolerated diagnostics (no type check) |
| `yarn check-types` | `tsc --noEmit` for node, web and misc projects, run concurrently |
| `yarn knip` | Unused files/exports/dependencies report (`config/knip.json`) |

## Tests

| Command | Purpose |
| --- | --- |
| `yarn test` | Jest unit/integration tests |
| `yarn test:coverage` | Jest with coverage (`config/jest.config.js`) |
| `yarn test:update` | Jest, updating snapshots |
| `yarn test:e2e` | Playwright app + profiling suites (parallel, see `docs/testing.md`) |
| `yarn test:e2e:app` | `app.e2e.ts` only |
| `yarn test:e2e:profile` | `profiling.e2e.ts` only (single worker, aggregate report) |
| `yarn test:e2e:latency` | Manual navigation latency probe |
| `yarn test:e2e:shards` | App suite across concurrent shards (`SHARDS`, `PW_WORKERS`, `NO_PROFILING`) |
| `yarn test:screenshot` | Playwright visual snapshots |
| `yarn test:screenshot:update` | Re-record visual snapshots |
| `yarn test:screenshot:install` | Install the Playwright Chromium browser |

## Agent docs

| Command | Purpose |
| --- | --- |
| `yarn agents:sync` | Regenerate the agent instruction copies (see `docs/agent-docs.md`) |
| `yarn agents:check` | Fail if any generated copy drifted (runs in pre-commit) |

Config lives in `config/` — never at the repository root, and always passed explicitly to
tools (e.g. `--config config/jest.config.js`). The one exception is the root `tsconfig.json`:
it exists so the VS Code TypeScript server and SonarLint analyze files with the same strict
options and path aliases as `yarn check-types`.
