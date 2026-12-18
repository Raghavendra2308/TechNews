import { deleteNewsPublishedBefore } from "../models/news.model";
import { invalidateNewsQueryCache } from "./newsQuery.service";

export const cleanUpOldNews = async (): Promise<number> => {
  const retentionWindowMs = 3 * 24 * 60 * 60 * 1000;
  const cutoff = new Date(Date.now() - retentionWindowMs);
  const deletedCount = await deleteNewsPublishedBefore(cutoff);
  if (deletedCount > 0) {
    invalidateNewsQueryCache();
  }
  console.log(`Deleted ${deletedCount} old news articles.`);
  return deletedCount;
};
