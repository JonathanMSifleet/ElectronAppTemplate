import { APP_INFO_CHANNEL, type AppInfo } from './ipc';

describe('ipc', () => {
  it('exposes a stable app info channel and payload shape', () => {
    const info: AppInfo = { name: 'Test', version: '1.0.0' };

    expect(APP_INFO_CHANNEL).toBe('app:get-info');
    expect(info).toEqual({ name: 'Test', version: '1.0.0' });
  });
});
