import { electronApp, optimizer } from '@electron-toolkit/utils';
import { app, BrowserWindow } from 'electron';
import { registerIpcHandlers } from './handlers';
import { logError, logInfo } from './logging';
import { createMainWindow } from './window';

const APP_USER_MODEL_ID = 'com.example.apptemplate';

let mainWindow: BrowserWindow | null = null;

const openMainWindow = async (): Promise<void> => {
  const window = await createMainWindow();
  mainWindow = window;
  window.on('closed', () => {
    if (mainWindow === window) {
      mainWindow = null;
    }
  });
};

void app.whenReady().then(() => {
  electronApp.setAppUserModelId(APP_USER_MODEL_ID);
  app.on('browser-window-created', (_event, window) => {
    optimizer.watchWindowShortcuts(window);
  });
  registerIpcHandlers();
  void openMainWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void openMainWindow();
    }
  });
  logInfo('[startup] app ready');
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

process.on('uncaughtException', error => {
  logError('[crash] Uncaught exception in the main process', error);
});
