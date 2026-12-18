import { contextBridge, ipcRenderer } from 'electron';
import { APP_INFO_CHANNEL } from '../shared';
import { electronHandler } from './index';

jest.mock('electron', () => ({
  contextBridge: { exposeInMainWorld: jest.fn() },
  ipcRenderer: { invoke: jest.fn() },
}));

describe('preload', () => {
  it('exposes the electron handler on the window', () => {
    const expose = contextBridge.exposeInMainWorld as jest.Mock;

    expect(expose).toHaveBeenCalledWith('electron', electronHandler);
  });

  it('requests app info over the shared channel', async () => {
    const invoke = ipcRenderer.invoke as jest.Mock;
    invoke.mockResolvedValue({ name: 'Test App', version: '1.2.3' });

    await expect(electronHandler.app.getInfo()).resolves.toEqual({
      name: 'Test App',
      version: '1.2.3',
    });
    expect(invoke).toHaveBeenCalledWith(APP_INFO_CHANNEL);
  });
});
