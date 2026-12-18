---
name: performance-profiling
description: Investigate CPU spikes, slow startup or unnecessary re-renders in an Electron + React app using CPU traces, React profiling and Playwright budgets.
---

# Performance profiling

Examine every change for performance regressions and worthwhile optimizations. Use these
tools when profiling or touching hot paths.

Pick the tool that matches the symptom instead of guessing.

## Symptoms → tools

| Symptom | Use |
| --- | --- |
| App feels hot / fans spin, no obvious cause | Chrome DevTools CPU profile attached to the main process (`--inspect`) |
| Slow startup | `[startup]` timing logs and Electron startup traces |
| UI jank, re-render storms | React DevTools Profiler, or the Playwright profiling suite |
| Paint or input lag | Chromium Performance panel; record a trace while reproducing the interaction |
| Main process blocking IPC replies | CPU profile and IPC timing logs; move heavy work to a worker or defer it |
| One-off manual session | `yarn start:profile` |

## Profiling suite (renderer)

`yarn test:e2e:profile` runs `src/__e2e__/profiling.e2e.ts` and writes
`logs/profiling-e2e-<stamp>.json`. Extend the suite with per-feature duration, heap and
render-count samples when a feature gets a performance budget.

The starter keeps the suite deliberately small. Add budgets as features are built, and run the
single-worker profiling project so measurements are not distorted by parallel work.

## Startup and main process

- Create the window first, then schedule background work; log phases as
  `[startup] <phase> (+Nms)` so the largest delta is obvious.
- Never block the main process with synchronous file I/O or CPU-heavy loops on the hot path.
  Lazy-load heavy or native modules inside the function that needs them.
- Offload long work to `src/main/workers/` or defer it so IPC replies stay fast.
- Prefer compact, atomic JSON writes for large caches and read caches lazily when possible.

## Renderer budgets

- Subscribe to state in the smallest component that needs it. A parent-level store subscription
  re-renders every child on each change.
- Read one store once per component with a `useShallow` selector instead of several
  `useSyncExternalStore` subscriptions; `config/zustand-selectors.js` enforces both rules.
- Avoid `useState`/`useEffect` for values that can be derived during render or handled in events.
- Keep tab views lazy through the view registry so first paint only parses the visible view.
- Defer work for off-screen content and use `content-visibility: auto` for large grids/lists.
- Decode images asynchronously (`decoding="async"`) and cache decoded results instead of
  re-fetching or re-decoding on every mount.
- Use `transition-colors`/named transition properties rather than `transition-all`, which can
  animate geometry during resizes.

## Render budgets in Playwright

When a budget fails, compare the report against the previous run and look first for parent-level
store subscriptions, synchronous work on mount, and repeated work that should be cached.
