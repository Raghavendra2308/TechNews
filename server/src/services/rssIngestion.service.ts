import {
  findExistingNormalizedUrls,
  findExistingTitleHashes,
  findNewsSourceId,
  insertNewsArticles,
} from '../models/news.model';
import type { Article } from '../types/article.types';
import { invalidateNewsQueryCache } from './newsQuery.service';
import { normalizeArticleUrl } from '../utils/urlNormalizer';
import { createArticleIdentityHash } from '../utils/titleHash';
import { isLayoffNews, categorizeNews, isTechRelatedCategory } from './newsCategory.service';
import { detectEnglishLanguage } from './languageDetection.service';
import { selectNewsImage } from './imageSelection.service';
import { filterArticlesWithUsableTitles } from './articleContentValidation.service';

export const persistRssArticles = async (
  sourceName: string,
  feedItemCount: number,
  articles: Article[],
): Promise<Article[]> => {
  const sourceId = await findNewsSourceId(sourceName);
  if (sourceId === null) {
    throw new Error(`${sourceName} source not found in the database`);
  }

  const stats = {
    invalid: 0,
    invalidTitle: 0,
    urlDuplicates: 0,
    blocklisted: 0,
    nonEnglish: 0,
    uncategorized: 0,
    titleDuplicates: 0,
  };

  const validUrlArticles: Array<{
    article: Article;
    normalizedUrl: string;
  }> = [];
  const seenNormalizedUrls = new Set<string>();
  const titledArticles = filterArticlesWithUsableTitles(articles);
  stats.invalidTitle = articles.length - titledArticles.length;
  for (const article of titledArticles) {
    const normalizedUrl = normalizeArticleUrl(article.url);
    if (!article.url.trim() || !normalizedUrl) {
      stats.invalid += 1;
      continue;
    }

    if (seenNormalizedUrls.has(normalizedUrl)) {
      stats.urlDuplicates += 1;
      continue;
    }
    seenNormalizedUrls.add(normalizedUrl);
    validUrlArticles.push({ article, normalizedUrl });
  }

  const existingUrls = await findExistingNormalizedUrls(
    validUrlArticles.map(({ normalizedUrl }) => normalizedUrl),
  );
  const prepared: Article[] = [];
  for (const { article, normalizedUrl } of validUrlArticles) {
    if (existingUrls.has(normalizedUrl)) {
      stats.urlDuplicates += 1;
      continue;
    }
    if (isLayoffNews(article.title, article.description)) {
      stats.blocklisted += 1;
      continue;
    }

    const language = detectEnglishLanguage(article.title, article.description);
    if (!language.isEnglish) {
      stats.nonEnglish += 1;
      continue;
    }

    const category = categorizeNews(article.title, article.description);
    if (!isTechRelatedCategory(category)) {
      stats.uncategorized += 1;
      continue;
    }

    const titleHash = createArticleIdentityHash(article.title, normalizedUrl);
    prepared.push({
      ...article,
      normalizedUrl,
      titleHash,
      category,
      image: selectNewsImage(article.image, category, normalizedUrl),
    });
  }

  const existingHashes = await findExistingTitleHashes(
    prepared.map(({ titleHash }) => titleHash),
  );
  const withinRunHashes = new Set<string>();
  const uniquePrepared = prepared.filter((article) => {
    if (
      existingHashes.has(article.titleHash) ||
      withinRunHashes.has(article.titleHash)
    ) {
      stats.titleDuplicates += 1;
      return false;
    }
    withinRunHashes.add(article.titleHash);
    return true;
  });

  if (uniquePrepared.length === 0) {
    console.log(
      `${sourceName} RSS fetch: feedItems=${feedItemCount}, invalid=${stats.invalid}, invalidTitle=${stats.invalidTitle}, urlDuplicates=${stats.urlDuplicates}, blocklisted=${stats.blocklisted}, nonEnglish=${stats.nonEnglish}, uncategorized=${stats.uncategorized}, titleDuplicates=${stats.titleDuplicates}, inserted=0`,
    );
    return [];
  }

  const insertedCount = await insertNewsArticles(sourceId, uniquePrepared);
  if (insertedCount > 0) {
    invalidateNewsQueryCache();
  }

  console.log(
    `${sourceName} RSS fetch: feedItems=${feedItemCount}, invalid=${stats.invalid}, invalidTitle=${stats.invalidTitle}, urlDuplicates=${stats.urlDuplicates}, blocklisted=${stats.blocklisted}, nonEnglish=${stats.nonEnglish}, uncategorized=${stats.uncategorized}, titleDuplicates=${stats.titleDuplicates}, inserted=${insertedCount}`,
  );
  return insertedCount > 0 ? uniquePrepared : [];
};
