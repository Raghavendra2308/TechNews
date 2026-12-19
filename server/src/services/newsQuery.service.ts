import { findNewsArticles } from "../models/news.model";
import { paginateNewsArticles, type NewsEventCoverage } from "./newsDeduplication.service";
import { buildNewsWhere } from "./newsQueryFilters.service";
import {
  getNewsDateWindow,
  selectNewsSections,
  type NewsDateWindow,
} from "./newsSections.service";
import type { NewsQuery } from "../validators/news.validator";

const NEWS_QUERY_CACHE_TTL_MS = 60_000;
const NEWS_QUERY_CACHE_MAX_ENTRIES = 50;
const FEATURED_PAGE_SIZE = 10;

type NewsArticleRecord = Awaited<ReturnType<typeof findNewsArticles>>[number];

interface NewsQueryCacheEntry {
  articles: NewsArticleRecord[];
  latestArticles: NewsArticleRecord[];
  latestArticleIds: number[];
  featuredArticles: NewsArticleRecord[];
  featured: NewsArticleRecord | null;
  trending: NewsEventCoverage<NewsArticleRecord>[];
  categories: string[];
  sources: string[];
  expiresAt: number;
}

type NewsQueryFeed = Omit<NewsQueryCacheEntry, "expiresAt">;

const newsQueryCache = new Map<string, NewsQueryCacheEntry>();
const pendingNewsQueries = new Map<string, Promise<NewsQueryFeed>>();
let newsQueryCacheGeneration = 0;

const getNewsQueryCacheKey = ({
  category,
  source,
  search,
  dateFrom,
  dateTo,
  sort,
  latest,
}: Pick<NewsQuery, "category" | "source" | "search" | "dateFrom" | "dateTo" | "sort" | "latest">, todayStart: Date): string =>
  JSON.stringify([
    category ?? null,
    source ?? null,
    search ?? null,
    dateFrom ?? null,
    dateTo ?? null,
    sort ?? null,
    latest ?? null,
    todayStart.toISOString(),
  ]);

const getCachedNewsFeed = (
  key: string,
): NewsQueryFeed | undefined => {
  const entry = newsQueryCache.get(key);
  if (!entry) {
    return undefined;
  }

  if (entry.expiresAt <= Date.now()) {
    newsQueryCache.delete(key);
    return undefined;
  }

  newsQueryCache.delete(key);
  newsQueryCache.set(key, entry);
  return {
    articles: entry.articles,
    latestArticles: entry.latestArticles,
    latestArticleIds: entry.latestArticleIds,
    featuredArticles: entry.featuredArticles,
    featured: entry.featured,
    trending: entry.trending,
    categories: entry.categories,
    sources: entry.sources,
  };
};

const cacheNewsFeed = (
  key: string,
  feed: NewsQueryFeed,
): void => {
  newsQueryCache.delete(key);
  newsQueryCache.set(key, {
    ...feed,
    expiresAt: Date.now() + NEWS_QUERY_CACHE_TTL_MS,
  });

  while (newsQueryCache.size > NEWS_QUERY_CACHE_MAX_ENTRIES) {
    const oldestKey = newsQueryCache.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    newsQueryCache.delete(oldestKey);
  }
};

export const invalidateNewsQueryCache = (): void => {
  newsQueryCacheGeneration += 1;
  newsQueryCache.clear();
  pendingNewsQueries.clear();
};

const getNewsQueryFeed = async (
  key: string,
  where: Parameters<typeof findNewsArticles>[0],
  dateWindow: NewsDateWindow,
): Promise<NewsQueryFeed> => {
  const cachedFeed = getCachedNewsFeed(key);
  if (cachedFeed) {
    return cachedFeed;
  }

  let pendingQuery = pendingNewsQueries.get(key);
  if (!pendingQuery) {
    const generation = newsQueryCacheGeneration;
    pendingQuery = (async () => {
      const sourceArticles = await findNewsArticles(where);
      const sections = selectNewsSections(sourceArticles, dateWindow);
      const latestArticleIds = [...sourceArticles]
        .sort(
          (left, right) =>
            right.publishedAt.getTime() - left.publishedAt.getTime() ||
            right.id - left.id,
        )
        .slice(0, 10)
        .map(({ id }) => id);
      const feed: NewsQueryFeed = {
        articles: sections.latestArticles,
        latestArticles: sections.latestArticles,
        latestArticleIds,
        featuredArticles: sections.featuredArticles,
        featured: sections.featured,
        trending: sections.trending,
        categories: [
          ...new Set(
            sourceArticles
              .map(({ category }) => category)
              .filter((category): category is string => Boolean(category)),
          ),
        ].sort((left, right) => left.localeCompare(right)),
        sources: [
          ...new Set(sourceArticles.map(({ source }) => source.name)),
        ].sort((left, right) => left.localeCompare(right)),
      };
      if (generation === newsQueryCacheGeneration) {
        cacheNewsFeed(key, feed);
      }
      return feed;
    })();
    pendingNewsQueries.set(key, pendingQuery);
  }

  try {
    return await pendingQuery;
  } finally {
    if (pendingNewsQueries.get(key) === pendingQuery) {
      pendingNewsQueries.delete(key);
    }
  }
};

export const getNewsPage = async ({
  page,
  limit,
  featuredPage,
  category,
  source,
  search,
  latest,
  sort,
  dateFrom,
  dateTo,
}: NewsQuery) => {
  const dateWindow = getNewsDateWindow();
  const where = buildNewsWhere(
    { category, source, search, dateFrom, dateTo },
    dateWindow,
  );
  const cacheKey = getNewsQueryCacheKey(
    { category, source, search, dateFrom, dateTo, sort, latest },
    dateWindow.todayStart,
  );
  const feed = await getNewsQueryFeed(cacheKey, where, dateWindow);
  const featuredPageResult = paginateNewsArticles(
    feed.featuredArticles,
    featuredPage,
    FEATURED_PAGE_SIZE,
  );
  let selectedArticles = [...feed.articles];
  if (sort === "oldest") {
    selectedArticles.reverse();
  }
  if (latest !== undefined) {
    selectedArticles = selectedArticles.slice(0, latest);
  }

  return {
    ...paginateNewsArticles(
      selectedArticles,
      latest === undefined ? page : 1,
      latest ?? limit,
    ),
    latestArticleIds: feed.latestArticleIds,
    featuredArticles: featuredPageResult.articles,
    featured: featuredPageResult.articles[0] ?? null,
    featuredPagination: featuredPageResult.pagination,
    facets: {
      categories: feed.categories,
      sources: feed.sources,
    },
    trending: feed.trending,
  };
};
