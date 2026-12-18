# Architecture

This is a starter Electron + React + TypeScript app. It is intentionally small so a new project
can grow from a clean, working base.

## Folder map

| Path | Purpose |
| --- | --- |
| `src/main/` | Electron main process: lifecycle, window, IPC handlers, filesystem/network work |
| `src/preload/` | `contextBridge` API exposed as `window.electron`, plus its type declarations |
| `src/renderer/` | React UI, Zustand state, React Query hooks, components and lazy views |
| `src/shared/` | Types, channel names and pure helpers safe to import from either process |
| `src/__e2e__/` | Playwright app, profiling and latency specs with a mocked IPC bridge |
| `src/renderer/__visual__/` | Playwright visual snapshots and responsive layout checks |
| `src/__mocks__/` | Jest asset mocks |
| `config/` | Every tool config (Biome, Jest, TypeScript, Playwright, electron-vite, builder) |
| `scripts/` | Repo tooling (type checking, lint helpers, release packaging, agent sync) |
| `docs/` | Detailed rules linked from `AGENTS.md` |
| `.github/skills/` | Recurring workflows loaded only when relevant |

## Data flow

1. **Renderer** reads IPC-backed data with React Query and keeps UI state in Zustand.
2. **Preload** exposes a small typed API on `window.electron` via `contextBridge`; it never
   leaks Node or Electron modules to the page.
3. **Main** handles IPC in `src/main/handlers.ts`, validates inputs, and performs work through
   domain modules (filesystem, network, workers, caches). Preload types are declared for the
   renderer in `src/renderer/preload.d.ts`.
4. **Shared** defines channel constants and payload types so both sides compile against the same
   contract.

The starter example is `app:get-info`:

- `src/shared/ipc.ts` defines `APP_INFO_CHANNEL` and `AppInfo`.
- `src/main/handlers.ts` registers the handler and reads the app name/version.
- `src/preload/index.ts` exposes `window.electron.app.getInfo()`.
- `src/renderer/views/HomeView/HomeView.tsx` loads it with React Query.

Replace this example with the first real domain feature; keep the three-file IPC contract.

## Adding a domain feature

1. Put types and channel constants in `src/shared/` (with tests for pure runtime logic).
2. Add main-process logic in `src/main/` (module + test). Register its IPC handlers in
   `src/main/handlers.ts`; keep the handler thin and validate payloads.
3. Expose it through `src/preload/index.ts` (by domain) and keep the preload types in sync.
4. Add renderer state in `src/renderer/state/` (Zustand) and/or React Query hooks, then build
   the view in `src/renderer/views/<Name>/` and register it in `views/registry/all.ts`.
5. Add tests next to every source file, update E2E/visual specs when relevant, and update these
   docs if a rule or pattern changes.

## Template placeholders

Search and replace before shipping a real app:

- `app-template`, `App Template`, `com.example.apptemplate`, `app-template.exe`
- `maintainers@example.com`, `https://example.com/auto-updates`
- `resources/icon.png`, `resources/icon.svg`
- Comments mentioning the starter example in `src/main/index.ts`, `src/renderer/index.html` and
  `config/nsis/installer.nsh`

## Known pitfalls

- Never call `indexedDB.open(name)` without a version just to check whether a database exists:
  it creates an empty database that can block a later upgrade. Use `indexedDB.databases()` first.
- Keep IPC channel names, preload methods and preload types in sync; a missing method fails at
  runtime where TypeScript cannot see it across the bridge.
- Coverage exclusions for Electron/Vite wiring are deliberate; do not add new source exclusions
  to hit the threshold.
- Grids/lists and keyboard navigation: subscribe to state inside the item, not the parent view,
  and give every interactive element an arrow-key path.
- Keep app-specific architecture notes here as the project grows; move detailed patterns into
  the relevant doc rather than bloating `AGENTS.md`.
