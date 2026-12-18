# Renderer patterns

Applies to `src/renderer/**`. See also `src/renderer/AGENTS.md` and `docs/electron.md`
for the process boundary.

## State

- **Zustand** (`src/renderer/state/`) owns client state. Keep stores small and expose actions
  alongside the state they change.
- **React Query** owns IPC-backed async state. Define stable array-literal keys
  (`['app-info']`) and set `staleTime` deliberately where a settings change must not be masked
  by the cache.
- Avoid `useState`/`useEffect`. Derive values during render, react in event handlers, and
  read/set store state through selectors or `store.getState()` outside React.
- Read store state through narrow selectors. A selector that returns a new object or array — an
  object/array literal, a `??`/`||` literal fallback, or a new array from `map`/`filter`/`slice`/… —
  produces a new reference on every call and makes React throw "The result of getSnapshot should
  be cached to avoid an infinite loop". Wrap those in `useShallow`.
- Subscribe to a store **once** per function: every `use*Store(...)` call is its own
  `useSyncExternalStore` subscription, so two calls run two selectors and two listeners on every
  store write. Read several values together:

  ```ts
  const { count, increment } = useAppStore(
    useShallow(state => ({ count: state.count, increment: state.increment }))
  );
  ```

  Both forms are errors from `config/zustand-selectors.js` (`noFreshSelectorValue` and
  `noRepeatedStoreSubscription`). Grouping does not change when a component re-renders; it only
  removes duplicate subscriptions.

## Rendering performance

- Subscribe to frequently changing state **inside** the smallest component that needs it, not
  in a parent view. Otherwise every change re-renders the whole tree.
- Keep expensive work out of render. Memoize derived lists only when measured, and avoid
  recreating callbacks or large objects on every render for memoized children.
- Defer off-screen work. Use `content-visibility: auto` with a `contain-intrinsic-size` for long
  lists/grids, and gate expensive image/cache resolution behind an `IntersectionObserver`
  (`useNearViewport`-style helper) rather than resolving every mounted item at once.
- Share `IntersectionObserver` instances per `(scroll root, margin)` pair rather than creating
  one observer per item.
- Every `<img>` sets `decoding="async"` (`no-img-sync-decode.grit`) so decode never blocks the
  renderer main thread. Avoid base64 `data:` URLs in `src`; hydrate from object URLs/caches.
- Prefer named transitions (`transition-colors`, `transition-[width]`, `transition-transform`)
  over `transition-all`, which animates geometry and forces layout work.
- Cancel subscriptions, timers and in-flight work in effect cleanups (when an effect is truly
  needed) and ignore results from superseded requests.
- For large text/JSON processing, move work to a Web Worker or the main process rather than
  blocking the renderer thread.

## Keyboard and remote navigation

- Every interactive element must be selectable without a mouse: arrow keys (including TV remotes
  that emit arrow keys) must reach it and Enter/Space must activate it.
- If you add a grid or remote navigation layer, use consistent landmark attributes (for example
  `data-grid-item`, `data-control-item`, `data-tab-button`, `data-back-button`) so the
  navigation hook can move focus and activate controls.
- Controls overlaid on a card need an arrow-key path into the group and back out; a transient
  overlay must never trap the user.

## Code splitting

- Lazy-load views through the registry in `src/renderer/views/registry/all.ts`, selected by the
  `@features/renderer-views` alias. Keep only the app shell eager; each view should be its own
  chunk so first paint does not parse views the user never opens.
- Keep Suspense boundaries close to the lazy view and reuse the shared loading fallback.
- Keep `src/renderer/index.tsx` to bootstrapping only.

## UI building blocks

- Tailwind only; the static `style` prop is lint-blocked for static values. Prefer design tokens
  declared in `src/renderer/tailwind.css` over raw hex values.
- Use `<Button>` from `src/renderer/components/Button`, not a native `<button>`.
- Import shared components through the `src/renderer/components` barrel.
- Keep theme tokens in one place; when using dynamic inline styles, mirror token values in a
  typed object instead of duplicating hex strings in components.
