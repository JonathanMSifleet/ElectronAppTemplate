# Code style

Biome is the only formatter and linter. Do not add, install, or run ESLint or Prettier.
Config: `config/biome.json`, plus the GritQL plugins `no-style-prop.grit`,
`no-button.grit`, `no-img-sync-decode.grit`, `no-underscored-props.grit`,
`no-redundant-undefined.grit` and the JavaScript plugins `blank-line-rules.js` and
`zustand-selectors.js`.

## Formatting (enforced)

- 2 spaces per indentation level, **spaces only** — never tabs. Convert tabs in any file you touch.
- Wrapped lines get exactly one extra 2-space level (never 4-space hanging indents).
- Line width 100, LF endings, single quotes, semicolons, trailing commas (`es5`),
  arrow parens only when needed, JSX attributes in double quotes.

## TypeScript

- `noExplicitAny` is an error — model the type, or use `unknown` plus a narrowing helper.
- Type-only imports use inline `type` syntax: `import { type Foo, bar } from './x'`.
- `useConst`, `noVar`, `useSingleVarDeclarator`, `useTemplate` are errors.
- `noNonNullAssertion` is a warning: prefer early returns over `!`.
- An optional property never repeats `undefined`: write `foo?: string`, never
  `foo?: string | undefined`. `no-redundant-undefined.grit` errors on interface and
  type-literal properties, optional class fields and optional parameters that spell out
  `| undefined`; there is no autofix, so delete the `| undefined` by hand. Because
  `exactOptionalPropertyTypes` still separates the two spellings when building the object,
  add a maybe-undefined value with a conditional spread —
  `...(detail === undefined ? {} : { detail })` — or `delete` the key instead of assigning
  `undefined`.

## Lint rules worth knowing

- `noForEach` is an error — use `for...of`, `map`, `filter`.
- `noExcessiveCognitiveComplexity` warns above 15; extract helpers instead of nesting.
- `noExcessiveLinesPerFile` errors above 1000 lines — split the file into cohesive modules.
- `noRestrictedImports`, `useUniqueElementIds`, `noChildrenProp` and the a11y rules are on;
  see `config/biome.json` for the exact allow-list.
- `noCommonJs` is an error — use ESM imports. Two deliberate exceptions live in the
  `overrides` block: `src/main/**` keeps lazy `require` calls for native and heavy modules,
  and tests `require` after `jest.mock` hoisting.
- `noUnusedExpressions` is an error: put a conditional call in an `if` statement instead of a
  bare `condition && call()`.
- **Arrow functions only.** `useConsistentFunctionStyle` (nursery, `style: "expression"`) is an
  error: never write a `function` declaration, always assign an arrow to a `const` —
  `const double = (x: number) => x * 2`, never `function double(x) { return x * 2; }`.
  Callbacks and class/object methods are unaffected. Because a `const` is not hoisted, declare
  the arrow before its first use; that is the only cost, and it is why the rule has no fixer.
  TypeScript overloads and `export default function` are still allowed by the rule, but default
  exports are written as `const Name = (...) => ...; export default Name;` for consistency.
- `useArrowFunction` replaces anonymous function expressions, and `useConsistentArrowReturn`
  drops the braces when the body is a single `return`.
- `useComponentExportOnlyModules` (the `react-refresh/only-export-components` equivalent) stays
  off: component files also export contexts, enums and helpers on purpose, and splitting them
  costs more than the dev-only fast-refresh win.
- `blank-line-rules.js` is a Biome JavaScript plugin with three warning rules and no autofix:
  - `blankLineBeforeReturn`: requires one empty line before `return` statements. Returns that are
    the first statement in a block or `case`/`default` clause, or the sole body of a braceless
    `if`/loop, are exempt. Leading comments are treated as part of the return — a blank line above
    the comment block satisfies the rule.
  - `blankLineBeforeIf`: requires one empty line before `if` statements unless every locally
    declared value used in the condition is declared with `const`/`let` and an initializer in the
    immediately preceding statement. Imports, globals and unresolved identifiers are ignored;
    conditions with no locally declared values are skipped, and `if` statements that are first in
    a block or clause, or a braceless body, are exempt. Leading comments are treated as part of
    the `if`, like the return rule.
  - `blankLineBeforeTry`: requires one empty line before `try` statements unless the immediately
    preceding statement is a `let` declaration whose variable is used or assigned inside the
    `try` (including `catch`/`finally`). `const` declarations do not qualify. First statements in
    a block or clause, and braceless bodies, are exempt; leading comments are treated as part of
    the `try`.
  - Silence them with `// biome-ignore lint/plugin/blankLineBeforeReturn: <reason>`,
    `// biome-ignore lint/plugin/blankLineBeforeIf: <reason>` or
    `// biome-ignore lint/plugin/blankLineBeforeTry: <reason>`.
- `zustand-selectors.js` is a Biome JavaScript plugin (GritQL cannot compare a selector
  against its call site, nor count calls inside one scope) with two error rules:
  - `noFreshSelectorValue`: a `use*Store` selector that returns a new object or array — a
    literal, a `??`/`||` literal fallback, or `map`/`filter`/`slice`/… — must be wrapped in
    `useShallow`, because a fresh reference on every call breaks React's
    `useSyncExternalStore` snapshot check. It reads every top-level `return` of a block body,
    so destructure-then-return selectors are caught too.
  - `noRepeatedStoreSubscription`: calling the same `use*Store` hook more than once in one
    function registers one subscription per call, so every store write runs every selector
    and listener. Read the values through a single `useShallow` selector instead.
  See `docs/react.md`. Silence either with
  `// biome-ignore lint/plugin/noFreshSelectorValue: <reason>` or
  `// biome-ignore lint/plugin/noRepeatedStoreSubscription: <reason>`.

## JSX rules (GritQL)

- The `style` prop is forbidden for static values — use Tailwind utilities. Dynamic values
  that reference JS identifiers (virtualizer sizing, theme objects) are still allowed.
- Use the `<Button>` component (`src/renderer/components/Button`) instead of a native
  `<button>`. Native buttons are only tolerated in tests and pre-existing legacy files.
- Every `<img>` must set `decoding="async"` (`no-img-sync-decode.grit`); a synchronous decode
  blocks the renderer main thread while images resolve.
- `scripts/check-underscored-props.cjs` rejects discarded props such as `{ name: _unused }`;
  drop the prop from the type or use it.

## Imports and file layout

- Prefer barrel imports (`src/renderer/components/index.ts`, `src/shared/index.ts`, ...).
- Biome's organize-imports assist runs in `lint:fix`.
- `index.ts` barrels may re-export only; anything with runtime logic goes in a named module.
