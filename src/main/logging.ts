import log from 'electron-log';

export const logInfo = (message: string): void => {
  log.info(message);
};

export const logError = (message: string, error?: unknown): void => {
  if (error === undefined) {
    log.error(message);

    return;
  }

  log.error(message, error);
};
