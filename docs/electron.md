# Electron

## Process split

| Area | Entry | Responsibility |
| --- | --- | --- |
| Main | `src/main/index.ts` | App lifecycle, window creation, IPC registration in `src/main/handlers.ts` |
| Preload | `src/preload/index.ts` | `contextBridge` API surface, typed for the window in `src/renderer/preload.d.ts` |
| Renderer | `src/renderer/index.tsx` | React UI; no Node access |

Adding an IPC channel means touching three places: the handler (`src/main/handlers.ts`), the
preload bridge in `src/preload/index.ts`, and the preload types. Keep them consistent.

`src/main/handlers.ts` is the composition root: as the app grows, split domain registrars into
`src/main/handlers/` and shared state into `src/main/handlers/state.ts` instead of letting one
file grow. The shared channel names and payload types belong in `src/shared/ipc.ts`.

## Window and lifecycle

- Create the window as early as possible. Schedule background startup work after the window
  exists (`app.whenReady().then(...)`) instead of awaiting it before opening the window.
- The starter window is created in `src/main/window.ts` with `show: false` and revealed on
  `ready-to-show` to avoid a white flash.
- Open external links through `shell.openExternal` in a `setWindowOpenHandler` and deny new
  in-app windows by default.
- Restore/persist window state only if the feature is needed; never let a corrupt state file
  stop the window opening.

## Security

- `nodeIntegration` off, `contextIsolation` on: the renderer talks to main only through
  `window.electron`, exposed by `src/preload/index.ts`.
- Keep the Content Security Policy in `src/renderer/index.html` in place; do not add
  `unsafe-inline`/`unsafe-eval`.
- Validate and narrow every payload arriving from the renderer. Prefer explicit type guards over
  casts, and never trust file paths or shell arguments.
- Only expose the minimum API surface through the bridge; group it by domain.
- Never import Node modules in `src/renderer/**`.

## Keeping the main process responsive

- Never block: no synchronous file I/O or CPU-heavy loops on the hot path.
- Lazy-require native/heavy modules inside the function that needs them, not at module scope.
- Offload long work to `src/main/workers/` or defer it so IPC replies stay fast. Bound
  concurrency when fanning out file/network work.
- Keep large IPC payloads binary (`Uint8Array`) rather than base64; structured clone cannot
  carry `Buffer` instances, so slice views when crossing the boundary.
- Production bundles are minified (`config/electron.vite.config.ts` sets `build.minify: 'oxc'`);
  dev runs stay unminified and fast to rebuild. Source maps are opt-in with
  `BUILD_SOURCEMAPS=1` and excluded from installers.
- Avoid re-reading large caches on the startup path. Load only what the first screen needs and
  fetch or parse the rest after paint or on demand.

## Logging and diagnostics

- Use `electron-log` through `src/main/logging.ts` (`logInfo`, `logError`), not `console.log`,
  for anything that should survive a restart.
- Log startup phases with timings so slow launches are diagnosable.
- Keep log retention bounded; prune old log files at startup once logging grows beyond a single
  file.
- Redirect long-running app output to a file rather than piping stdout into a consumer that can
  close early (e.g. `head`), which can kill main-process timers.

## Local data

- Keep user data under the app's userData directory, not the install directory.
- Write JSON caches atomically (write temp file, then rename). Compact large caches when human
  editing is not needed; keep configs and checkpoints indented.
- Treat cached data as the source of truth while browsing: don't re-fetch network data on every
  render or navigation. Refresh in the background and push updates to the renderer over IPC.
