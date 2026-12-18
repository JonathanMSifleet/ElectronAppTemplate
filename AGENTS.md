# Electron React Template

A local-first Electron + React + TypeScript desktop starter: main / preload / renderer split,
typed IPC, local data, and a complete lint, test and release toolchain.

Stack: Electron (main / preload / renderer) · React 19 · TypeScript · Zustand · React Query ·
Tailwind CSS · Jest + Playwright · Biome · electron-vite.

## Verify before finishing

```bash
yarn lint            # Biome + repo lint scripts + type checks + knip
yarn test:coverage   # required; 80% coverage thresholds
```

Never use `--no-verify`; the pre-commit hook runs these plus visual tests.

## Global conventions

- TypeScript everywhere; no `any`. Every source file ships with tests next to it.
- 2-space indent, spaces only. Biome is the only formatter/linter — never ESLint or Prettier.
- Prefer barrel imports.
- Arrow functions only: never write a `function` declaration, assign an arrow to a `const`.
- Renderer: Zustand for client state, React Query for IPC-backed data, and avoid
  `useState`/`useEffect` unless the behaviour genuinely needs them.
- Electron: never block the main process, lazy-load heavy modules, and cross the process
  boundary only through `contextBridge` + IPC.
- Add a rule here only after the same mistake happened twice; details belong in `docs/`.
- Examine every new change for performance regressions and worthwhile optimizations before
  finishing; see `docs/react.md`, `docs/electron.md` and the `performance-profiling` skill.
- Every user-interactable element must be selectable without a mouse: the arrow keys (including
  TV remotes that emit arrow keys) must reach it and Enter/Space must activate it. This includes
  controls overlaid on a card — give the card an arrow-key path into the group instead of
  leaving the buttons mouse-only.
- **Update the template when something reusable changes.** A new lint rule, config, skill,
  test helper or better way of doing something should be copied back into the source template
  so the next project starts with it.

## Details

| Topic | Read |
| --- | --- |
| All commands and config locations | `docs/commands.md` |
| Formatting, lint and JSX rules | `docs/code-style.md` |
| Tests and coverage policy | `docs/testing.md` |
| Renderer patterns and perf pitfalls | `docs/react.md` |
| Main process, security, logging | `docs/electron.md` |
| Data flow and starter architecture | `docs/architecture.md` |
| How to maintain these docs | `docs/agent-docs.md` |

Scoped rules live with their code: `src/main/AGENTS.md`, `src/renderer/AGENTS.md`.
Recurring one-off workflows are skills under `.github/skills/`.

`.github/copilot-instructions.md` and `CLAUDE.md` are generated — edit `AGENTS.md`, then run
`yarn agents:sync`.
