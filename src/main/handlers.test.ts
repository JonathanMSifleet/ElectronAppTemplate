import { ipcMain } from 'electron';
import { APP_INFO_CHANNEL, type AppInfo } from '../shared';
import { createAppInfo, registerIpcHandlers } from './handlers';

jest.mock('electron', () => ({
  app: {
    getName: jest.fn(() => 'Test App'),
    getVersion: jest.fn(() => '1.2.3'),
  },
  ipcMain: { handle: jest.fn() },
}));

describe('handlers', () => {
  it('creates app info payloads', () => {
    expect(createAppInfo('Demo', '2.0.0')).toEqual({ name: 'Demo', version: '2.0.0' });
  });

  it('registers the app info handler', () => {
    registerIpcHandlers();
    const handle = ipcMain.handle as jest.Mock;

    expect(handle).toHaveBeenCalledWith(APP_INFO_CHANNEL, expect.any(Function));
    const handler = handle.mock.calls[0]?.[1] as () => AppInfo;
    expect(handler()).toEqual({ name: 'Test App', version: '1.2.3' });
  });
});
