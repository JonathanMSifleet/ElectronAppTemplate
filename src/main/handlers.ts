import { app, ipcMain } from 'electron';
import { APP_INFO_CHANNEL, type AppInfo } from '../shared';

export const createAppInfo = (name: string, version: string): AppInfo => ({ name, version });

export const registerIpcHandlers = (): void => {
  ipcMain.handle(APP_INFO_CHANNEL, () => createAppInfo(app.getName(), app.getVersion()));
};
