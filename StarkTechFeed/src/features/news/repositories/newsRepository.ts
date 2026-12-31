import type { AppDatabase } from '../../../shared/database/db'
import type { NewsArticleRecord } from '../../../shared/database/schema'
import type { CloudNewsArticleRecord } from '../../../shared/firebase/cloudSchema'
import type { NewsArticle, NewsFacets } from '../types'
import { normalizeArticleUrl } from '../../../shared/utils/url'
import {
  getExistingArticleKeys,
  insertArticles,
} from './articleWriter'
import { requireAdminAuthorization } from '../../auth/services/firebaseAuthService'

export { getExistingArticleKeys, insertArticles }

const DESCRIPTION_PLACEHOLDER = 'Read the full story for details.'

export const toNewsArticle = (
  record: NewsArticleRecord | CloudNewsArticleRecord,
): NewsArticle => {
  const description = record.description
    ?.replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  return {
    id: record.id ?? 0,
    title: record.title,
    description: description && description !== DESCRIPTION_PLACEHOLDER
      ? description
      : null,
    url: record.url,
    image: record.image,
    publishedAt: record.publishedAt,
    category: record.category,
    sourceName: record.sourceName,
  }
}

export const mergeNewsArticlesByUrl = (
  preferredArticles: readonly NewsArticle[],
  additionalArticles: readonly NewsArticle[],
): NewsArticle[] => {
  const seenUrls = new Set<string>()
  return [...preferredArticles, ...additionalArticles].filter((article) => {
    const normalizedUrl = normalizeArticleUrl(article.url)
    const key = normalizedUrl
      ? `url:${normalizedUrl}`
      : `id:${article.id}`
    if (seenUrls.has(key)) return false
    seenUrls.add(key)
    return true
  })
}

export const countNews = (database: AppDatabase): Promise<number> =>
  database.news.count()

export const deleteAllNews = async (database: AppDatabase): Promise<void> => {
  await requireAdminAuthorization(database)
  await database.news.clear()
}

export const deleteNewsBefore = async (
  database: AppDatabase,
  cutoffIso: string,
): Promise<number> =>
  database.news.where('publishedAt').below(cutoffIso).delete()

export const listRetainedArticles = async (
  database: AppDatabase,
  cutoffIso: string,
  nowIso: string,
): Promise<NewsArticleRecord[]> => {
  const records = await database.news
    .where('publishedAt')
    .between(cutoffIso, nowIso, true, true)
    .toArray()
  return records
    .filter(
      (record) =>
        record.category !== 'General' &&
        record.category !== 'Layoffs & Workforce Changes',
    )
    .sort(
      (left, right) =>
        right.publishedAt.localeCompare(left.publishedAt) ||
        (right.id ?? 0) - (left.id ?? 0),
    )
}

export const computeFacets = (
  records: Array<Pick<NewsArticle, 'category' | 'sourceName'>>,
): NewsFacets => ({
  categories: [...new Set(records.map((record) => record.category).filter((category): category is string => Boolean(category)))].sort(),
  sources: [...new Set(records.map((record) => record.sourceName))].sort(),
})

export const matchesFilters = (
  record: Pick<NewsArticle, 'title' | 'description' | 'category' | 'sourceName'>,
  filters: { category?: string; source?: string; search?: string },
): boolean => {
  if (filters.category && record.category !== filters.category) return false
  if (filters.source && record.sourceName !== filters.source) return false
  if (filters.search) {
    const haystack = `${record.title} ${record.description ?? ''} ${record.category ?? ''} ${record.sourceName}`.toLowerCase()
    const matches = filters.search
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
      .every((term) => haystack.includes(term))
    if (!matches) return false
  }
  return true
}
