import { type Page } from '@playwright/test';
import { type AppInfo } from '../shared';

export const APP_INFO_FIXTURE: AppInfo = { name: 'App Template', version: '0.1.0' };

export const installElectronMock = async (
  page: Page,
  appInfo: AppInfo = APP_INFO_FIXTURE
): Promise<void> => {
  await page.addInitScript(info => {
    window.electron = {
      app: {
        getInfo: async () => info,
      },
    };
  }, appInfo);
};
