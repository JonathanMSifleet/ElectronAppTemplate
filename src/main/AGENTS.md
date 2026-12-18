# Main process rules

Applies to `src/main/**`. Full context: `docs/electron.md`, `docs/architecture.md`.

- Entry is `src/main/index.ts`; the window is created in `src/main/window.ts` and IPC handlers
  are registered in `src/main/handlers.ts`. Keep `handlers.ts` a thin composition root as
  domain handlers are added.
- A new IPC channel touches three places: the handler, the `contextBridge` API in
  `src/preload/index.ts`, and the preload types (`src/renderer/preload.d.ts`). Keep them in
  sync, with channel names and payload types shared from `src/shared/`.
- Never block the main process: no synchronous file I/O, no CPU-heavy loops on the hot path,
  no module-scope requires of native or heavy modules.
- Offload long work to `src/main/workers/` or defer it so IPC replies stay fast. Validate and
  narrow every payload arriving from the renderer.
- Log through `electron-log` (`src/main/logging.ts`) instead of `console.log`.
- Keep `nodeIntegration` off and `contextIsolation` on; expose only the minimum API surface
  through `window.electron`.
- `src/main/index.ts` and `src/main/window.ts` are excluded from coverage as Electron wiring;
  every other module needs a `.test.ts` next to it.
- Write files atomically and keep user data under the app's userData directory, never the
  install directory. Cache expensive data instead of re-fetching it on every window or IPC
  call.
