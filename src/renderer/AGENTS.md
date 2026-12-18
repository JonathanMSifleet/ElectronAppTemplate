# Renderer rules

Applies to `src/renderer/**`. Full context: `docs/react.md`.

- Zustand (`src/renderer/state/`) for client state, React Query for IPC-backed data.
  Avoid `useState`/`useEffect` unless the value cannot be derived or handled by an event.
- Read Zustand with narrow selectors (`config/zustand-selectors.js`). Wrap selectors that return
  a new object or array in `useShallow`, and subscribe to a store **once** per function — read
  several values together with `useShallow` instead of calling the hook twice.
- Read frequently changing store state inside the leaf component that needs it, not in the
  parent view, or every interaction re-renders the whole tree.
- Reach the main process only through `window.electron`; never import Node modules here.
- Tailwind classes only (the static `style` prop is lint-blocked). Use `<Button>` from
  `src/renderer/components/Button` instead of a native `<button>`.
- Set `decoding="async"` on every `<img>` so image decode never blocks the renderer thread. The
  `no-img-sync-decode.grit` plugin fails lint when it is missing.
- Lazy-load views through `src/renderer/views/registry/all.ts` (`@features/renderer-views`); keep
  only the app shell eager in the entry chunk.
- Every interactive element must be reachable with the arrow keys (including TV remotes that
  emit arrow keys) and activate on Enter/Space. If navigation uses landmark attributes, keep
  them consistent so controls overlaid on a card can be entered and exited without trapping
  focus. Never ship a button that only a mouse can reach.
- Defer expensive off-screen work (image/cache resolution, large lists) and use named Tailwind
  transitions rather than `transition-all`.
