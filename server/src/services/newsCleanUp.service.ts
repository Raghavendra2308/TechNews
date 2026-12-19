import { deleteNewsPublishedBefore } from "../models/news.model";
import { invalidateNewsQueryCache } from "./newsQuery.service";
import { env } from "../config";

export const getNewsRetentionCutoff = (now: Date = new Date()): Date =>
  new Date(now.getTime() - env.newsRetentionDays * 24 * 60 * 60 * 1000);

export const cleanUpOldNews = async (): Promise<number> => {
  const cutoff = getNewsRetentionCutoff();
  const deletedCount = await deleteNewsPublishedBefore(cutoff);
  if (deletedCount > 0) {
    invalidateNewsQueryCache();
  }
  console.log(`Deleted ${deletedCount} old news articles.`);
  return deletedCount;
};
