---
name: windows-release
description: Build the Windows NSIS installer with electron-builder. Use when asked to package a release, produce the installer .exe, debug a failed packaging run, or a build that cannot clean `dist/`.
---

# Windows release build

## Commands

| Goal | Command |
| --- | --- |
| Windows installer in `dist/` | `yarn build:dist` |
| Bundles only, no packaging | `yarn build` |

The `npm run <script>` forms work too. `npm install`/`npx` do not: `devEngines` pins yarn.

## What the installer does

- NSIS assisted installer (`config/electron-builder.yml`): the user picks per-user or
  per-machine, may change the install folder, and gets Start Menu and desktop shortcuts.
- `config/nsis/installer.nsh` adds a "Pin App Template to the taskbar" checkbox after the
  install-directory page. It pins through `StdUtils.InvokeShellVerb`, which invokes the shell
  verb as the interactive user even when the install elevates. A refused pin is only logged and
  never fails the install. The uninstaller unpins, except while it runs as part of an update.
- The same include defines `customCheckAppRunning`, which overrides electron-builder's
  "is the app running?" check. The stock check launches PowerShell twice
  (`IS_POWERSHELL_AVAILABLE`) before writing anything; the override uses the `nsProcess`
  plugin instead.
- User data lives in `%APPDATA%` (or the platform equivalent), never in the install folder,
  because install directories are read-only for per-machine installs and replaced on every
  update.
- Replace the placeholder product name, `appId`, executable name and icons when starting a new
  project: `package.json`, `config/electron-builder.yml`, `config/nsis/installer.nsh`,
  `src/main/index.ts` and `resources/`.

## What `scripts/build-windows.ps1` does

1. Runs `yarn install --frozen-lockfile` if `node_modules` is missing.
2. Deletes stale artifacts (`*.exe`, `*.blockmap`, `latest*.yml`, `win-unpacked`,
   `builder-debug.yml`, `builder-effective-config.yaml`, `.icon-ico`) with retries.
3. Runs `yarn build` (electron-vite), then
   `electron-builder --config config/electron-builder.yml --win nsis --x64 --publish never`
   with `CSC_IDENTITY_AUTO_DISCOVERY=false` and `--config.win.signExecutable=false`, which
   skips code signing but keeps resource editing (app icon, version info, manifest). The
   artifact is `dist/<name>-<version>-setup.exe`.
4. Removes intermediate artifacts again (`win-unpacked`, `builder-*.yml`, `.icon-ico`).

## Gotchas

- `Failed to remove ... after 5 attempts` means a running app or Explorer window holds `dist/`.
  Close it and rerun.
- The packaging step is Windows/PowerShell only, and the script refuses to run without `yarn`.
- Taskbar pinning can be refused by group policy or by the Start menu pin settings. Verify the
  checkbox on a real machine after changing `config/nsis/installer.nsh`.
- NSIS changes to `customUnInstall` only take effect one version later: the uninstaller that
  runs belongs to the previously installed version.
- In `config/nsis/installer.nsh`, keep page callbacks inside the `customPageAfterChangeDir`
  macro. A top-level `Function` is compiled before electron-builder registers MUI and the NSIS
  plugins, so `MUI_HEADER_TEXT` and `${isUpdated}` fail there. Declare page `Var`s under
  `!ifndef BUILD_UNINSTALLER` or the uninstaller pass warns (warnings are errors).
- NSIS wants a real `.ico` for `installerIcon`; `resources/icon.png` fails with "invalid icon
  file". Leave both icon options unset so electron-builder derives a `.ico` from `win.icon`.
- Never pass `win.signAndEditExecutable=false` to skip signing: it also skips stamping the
  icon, version info and manifest, so shortcuts, the taskbar and the installer show the
  default Electron icon. Use `win.signExecutable=false` instead.
- A release commit still has to pass `yarn agents:check`, `yarn lint` and
  `yarn test:coverage` (pre-commit runs them; never `--no-verify`).
- Production source maps stay in `out/` but `config/electron-builder.yml` excludes
  `out/**/*.map` from the package.
- `scripts/after-pack.cjs` intentionally keeps Chromium's SwiftShader/Vulkan fallback and
  `dxcompiler.dll`. Removing them leaves VM/remote-desktop machines without a software fallback
  or breaks Skia Graphite hardware rasterization.
