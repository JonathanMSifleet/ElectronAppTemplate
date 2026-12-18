# Documentation index

Detailed project rules live here so [`AGENTS.md`](../AGENTS.md) can stay small and only
carry what every request needs. Read only the file that is relevant to the task.

| Document | Contents |
| --- | --- |
| [`commands.md`](./commands.md) | Every Yarn script, what it does, and the config file behind it |
| [`code-style.md`](./code-style.md) | Biome formatting/lint rules, custom plugins, imports |
| [`testing.md`](./testing.md) | Jest setup, coverage policy, Playwright suites |
| [`react.md`](./react.md) | Renderer patterns: Zustand, React Query, rendering perf |
| [`electron.md`](./electron.md) | Process split, IPC, security, lazy loading, logging |
| [`architecture.md`](./architecture.md) | Starter data flow and where new code belongs |
| [`agent-docs.md`](./agent-docs.md) | How to maintain these docs and the generated agent files |

Scoped rules for a subsystem live next to its code: `src/main/AGENTS.md`,
`src/renderer/AGENTS.md`.

Requirements: Node `>=20.19.0`, Yarn `1.22.x` (pinned by `packageManager` in `package.json`).
