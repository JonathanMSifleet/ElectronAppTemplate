const fs = require('node:fs');
const { execSync } = require('node:child_process');

const appDir = 'release/app';

function installElectronBinary() {
  try {
    const installScript = require.resolve('electron/install.js');
    console.log('[postinstall] Ensuring Electron binary is installed...');
    execSync(`"${process.execPath}" "${installScript}"`, { stdio: 'inherit' });
  } catch (error) {
    if (error.code === 'MODULE_NOT_FOUND') {
      console.log('[postinstall] Skipping Electron binary install: electron is not installed.');
      return;
    }
    throw error;
  }
}

installElectronBinary();

if (!fs.existsSync(appDir)) {
  console.log(`[postinstall] Skipping electron-builder install-app-deps: ${appDir} does not exist.`);
  process.exit(0);
}

console.log('[postinstall] Running electron-builder install-app-deps...');
execSync('electron-builder install-app-deps', { stdio: 'inherit' });
