import { type Page } from '@playwright/test';

export const installVisualMock = async (page: Page): Promise<void> => {
  await page.addInitScript(() => {
    window.electron = {
      app: {
        getInfo: async () => ({ name: 'App Template', version: '0.1.0' }),
      },
    };
  });
};
