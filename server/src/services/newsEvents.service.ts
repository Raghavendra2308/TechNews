export interface NewsUpdate {
  completedAt: string;
  successfulSources: number;
}

type NewsUpdateListener = (update: NewsUpdate) => void;

const listeners = new Set<NewsUpdateListener>();

export const subscribeToNewsUpdates = (
  listener: NewsUpdateListener,
): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const publishNewsUpdate = (update: NewsUpdate): void => {
  for (const listener of listeners) {
    listener(update);
  }
};
