let isIngestionRunning = false;

export const tryAcquireIngestionLock = (): boolean => {
  if (isIngestionRunning) return false;
  isIngestionRunning = true;
  return true;
};

export const releaseIngestionLock = (): void => {
  isIngestionRunning = false;
};
