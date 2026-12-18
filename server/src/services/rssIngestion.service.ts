import { findNewsSourceId, insertNewsArticles } from '../models/news.model';
import type { Article } from '../types/article.types';
import { invalidateNewsQueryCache } from './newsQuery.service';

export const persistRssArticles = async (
  sourceName: string,
  feedItemCount: number,
  articles: Article[],
): Promise<void> => {
  const sourceId = await findNewsSourceId(sourceName);
  if (sourceId === null) {
    throw new Error(`${sourceName} source not found in the database`);
  }

  const validArticles = articles.filter((article) => article.url.trim());
  const insertedCount = await insertNewsArticles(sourceId, validArticles);
  if (insertedCount > 0) {
    invalidateNewsQueryCache();
  }

  const skippedDuplicateCount = validArticles.length - insertedCount;
  console.log(
    `${sourceName} RSS fetch: feedItems=${feedItemCount}, validArticles=${validArticles.length}, inserted=${insertedCount}, skippedDuplicates=${skippedDuplicateCount}`,
  );
};
