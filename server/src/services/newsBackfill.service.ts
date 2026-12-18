import {
  findBusinessNews,
  findUncategorizedNews,
  reclassifyBusinessNewsAsLayoffs,
  updateNewsCategories,
} from '../models/news.model';
import { categorizeNews } from './newsCategory.service';
import { invalidateNewsQueryCache } from './newsQuery.service';

export const backfillNewsCategories = async (): Promise<void> => {
  try {
    const [uncategorizedArticles, businessArticles] = await Promise.all([
      findUncategorizedNews(),
      findBusinessNews(),
    ]);

    const idsByCategory = new Map<string, number[]>();
    for (const article of uncategorizedArticles) {
      const category = categorizeNews(article.title, article.description);
      const ids = idsByCategory.get(category) ?? [];
      ids.push(article.id);
      idsByCategory.set(category, ids);
    }

    const updatedCount = await updateNewsCategories(
      [...idsByCategory].map(([category, ids]) => ({ category, ids })),
    );
    const layoffsIds = businessArticles
      .filter(
        ({ title, description }) =>
          categorizeNews(title, description) ===
          'Layoffs & Workforce Changes',
      )
      .map(({ id }) => id);
    const reclassifiedCount =
      await reclassifyBusinessNewsAsLayoffs(layoffsIds);

    if (updatedCount > 0 || reclassifiedCount > 0) {
      invalidateNewsQueryCache();
    }

    console.log(
      `Updated categories for ${updatedCount} articles; reclassified ${reclassifiedCount} layoff articles.`,
    );
  } catch (error) {
    console.error('News category backfill failed:', error);
    throw error;
  }
};
