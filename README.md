# Electron + React App Template

Starter template for a local-first Electron + React + TypeScript desktop app. It carries the
config, agent instructions, skills, docs and project conventions used by REPlexLite so a new,
unrelated project starts with the same tooling from day one.

## Starting a new project

1. Copy this directory into a new repository and run `yarn install`.
2. Replace the template placeholders:
   - `app-template` / `App Template` / `com.example.apptemplate` in `package.json`,
     `config/electron-builder.yml`, `config/nsis/installer.nsh`, `src/main/index.ts`,
     `src/renderer/index.html` and the docs.
   - The placeholder artwork in `resources/icon.png` and `resources/icon.svg`.
3. Run `yarn start` and begin building the app.

## Verify before finishing

```bash
yarn lint
yarn test:coverage
```

Commands are documented in [`docs/commands.md`](./docs/commands.md). Agent instructions live in
[`AGENTS.md`](./AGENTS.md); detailed rules live in [`docs/`](./docs/README.md).

## Keeping the template current

When the app gains something reusable — a new lint rule, config, skill, test helper or a better
way of doing something — update the source template too so the next project inherits it.
