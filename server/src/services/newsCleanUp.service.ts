import { deleteNewsPublishedBefore } from "../models/news.model";

export const cleanUpOldNews = async (): Promise<number> => {
  const retentionWindowMs = 7 * 24 * 60 * 60 * 1000;
  const cutoff = new Date(Date.now() - retentionWindowMs);
  const deletedCount = await deleteNewsPublishedBefore(cutoff);
  console.log(`Deleted ${deletedCount} old news articles.`);
  return deletedCount;
};
