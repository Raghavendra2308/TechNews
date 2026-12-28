import { useQuery } from '@tanstack/react-query'
import {
  NEWS_PAGE_SIZE,
  NEWS_RETENTION_MS,
} from '../../../shared/constants/appConfig'
import { appDb } from '../../../shared/database/db'
import type { NewsArticleRecord } from '../../../shared/database/schema'
import {
  computeFacets,
  listRetainedArticles,
  matchesFilters,
  toNewsArticle,
} from '../repositories/newsRepository'
import { getNewsDateWindow, selectNewsSections } from '../utils/sections'
import { paginateNewsArticles } from '../utils/deduplication'
import type {
  NewsArticle,
  NewsDashboardSnapshot,
} from '../types'
import { useNewsSync } from './useNewsSync'

export interface NewsDashboardFilters {
  category?: string
  source?: string
  search?: string
  page: number
}

export const buildNewsDashboardSnapshot = (
  records: NewsArticleRecord[],
  filters: NewsDashboardFilters,
  now: Date,
): NewsDashboardSnapshot => {
  const facets = computeFacets(records)
  const filtered = records.filter((record) =>
    matchesFilters(record, {
      category: filters.category,
      source: filters.source,
      search: filters.search,
    }),
  )
  const articles: NewsArticle[] = filtered.map(toNewsArticle)
  const candidates = articles.map((article) => ({
    ...article,
    publishedAt: new Date(article.publishedAt),
  }))
  const sections = selectNewsSections(candidates, getNewsDateWindow(now))
  const latestArticles = sections.latestArticles.map((candidate) => ({
    ...candidate,
    publishedAt: candidate.publishedAt.toISOString(),
  }))
  const { items, pagination } = paginateNewsArticles(
    latestArticles,
    filters.page,
    NEWS_PAGE_SIZE,
  )

  return {
    featuredArticles: sections.featuredArticles.map((candidate) => ({
      ...candidate,
      publishedAt: candidate.publishedAt.toISOString(),
    })),
    latestArticles,
    latestPageItems: items,
    trending: sections.trending.map(({ article, sourceCoverage }) => ({
      article: {
        ...article,
        publishedAt: article.publishedAt.toISOString(),
      },
      sourceCoverage,
    })),
    facets,
    pagination,
  }
}

export const useNewsDashboard = (filters: NewsDashboardFilters) => {
  const sync = useNewsSync()
  const syncStamp = sync.dataUpdatedAt

  const snapshotQuery = useQuery({
    queryKey: [
      'news',
      'dashboard',
      filters.category ?? '',
      filters.source ?? '',
      filters.search ?? '',
      filters.page,
      syncStamp,
    ],
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: false,
    retry: false,
    queryFn: async (): Promise<NewsDashboardSnapshot> => {
      const now = new Date()
      const cutoffIso = new Date(
        now.getTime() - NEWS_RETENTION_MS,
      ).toISOString()
      const records = await listRetainedArticles(
        appDb,
        cutoffIso,
        now.toISOString(),
      )
      return buildNewsDashboardSnapshot(records, filters, now)
    },
  })

  return {
    sync,
    snapshot: snapshotQuery.data,
    isPending: snapshotQuery.isPending,
    isError: snapshotQuery.isError,
    error: snapshotQuery.error,
    refetch: snapshotQuery.refetch,
    lastUpdated: syncStamp ? new Date(syncStamp) : undefined,
  }
}
