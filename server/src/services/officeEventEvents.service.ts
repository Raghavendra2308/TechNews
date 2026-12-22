export interface OfficeEventUpdate {
  updatedAt: string;
}

type OfficeEventUpdateListener = (update: OfficeEventUpdate) => void;

const listeners = new Set<OfficeEventUpdateListener>();

export const subscribeToOfficeEventUpdates = (
  listener: OfficeEventUpdateListener,
): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const publishOfficeEventUpdate = (): void => {
  const update = { updatedAt: new Date().toISOString() };
  for (const listener of listeners) {
    try {
      listener(update);
    } catch (error) {
      listeners.delete(listener);
      console.error("Office event update listener failed:", error);
    }
  }
};
