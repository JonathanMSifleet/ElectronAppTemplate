import log from 'electron-log';
import { logError, logInfo } from './logging';

jest.mock('electron-log', () => ({
  __esModule: true,
  default: { info: jest.fn(), error: jest.fn() },
}));

describe('logging', () => {
  const info = log.info as jest.Mock;
  const error = log.error as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('logs info messages', () => {
    logInfo('hello');

    expect(info).toHaveBeenCalledWith('hello');
  });

  it('logs errors with and without details', () => {
    logError('failed');
    logError('failed', new Error('boom'));

    expect(error).toHaveBeenNthCalledWith(1, 'failed');
    expect(error).toHaveBeenNthCalledWith(2, 'failed', expect.any(Error));
  });
});
