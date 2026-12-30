import {
  NEWS_PAGE_SIZE,
  NEWS_RETENTION_MS,
} from '../../../shared/constants/appConfig'
import type { CloudNewsArticleRecord } from '../../../shared/firebase/cloudSchema'
import { useFirestoreLiveQuery } from '../../../shared/hooks/useFirestoreLiveQuery'
import { useCallback, useMemo } from 'react'
import {
  computeFacets,
  matchesFilters,
  toNewsArticle,
} from '../repositories/newsRepository'
import {
  listRetainedCloudArticles,
  subscribeRetainedCloudArticles,
} from '../repositories/newsCloudRepository'
import { getNewsDateWindow, selectNewsSections } from '../utils/sections'
import { paginateNewsArticles } from '../utils/deduplication'
import type {
  NewsArticle,
  NewsDashboardSnapshot,
} from '../types'

export interface NewsDashboardFilters {
  category?: string
  source?: string
  search?: string
  page: number
}

export const buildNewsDashboardSnapshot = (
  records: CloudNewsArticleRecord[],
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
  const cutoffIso = useMemo(
    () => new Date(Date.now() - NEWS_RETENTION_MS).toISOString(),
    [],
  )
  const queryKey = useMemo(
    () => [
      'news',
      'dashboard',
      filters.category ?? '',
      filters.source ?? '',
      filters.search ?? '',
      filters.page,
    ] as const,
    [
      filters.category,
      filters.source,
      filters.search,
      filters.page,
    ],
  )
  const queryFn = useCallback(async (): Promise<NewsDashboardSnapshot> => {
    const now = new Date()
    const records = await listRetainedCloudArticles(
      cutoffIso,
      now.toISOString(),
    )
    return buildNewsDashboardSnapshot(records, filters, now)
  }, [
    cutoffIso,
    filters.category,
    filters.source,
    filters.search,
    filters.page,
  ])
  const listen = useCallback(
    (
      onSnapshot: (snapshot: NewsDashboardSnapshot) => void,
      error: (error: Error) => void,
    ) =>
      subscribeRetainedCloudArticles(
        cutoffIso,
        (records) => {
          const now = new Date()
          onSnapshot(buildNewsDashboardSnapshot(records, filters, now))
        },
        error,
      ),
    [
      cutoffIso,
      filters.category,
      filters.source,
      filters.search,
      filters.page,
    ],
  )
  const snapshotQuery = useFirestoreLiveQuery(queryKey, queryFn, listen, {
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  })

  return {
    snapshot: snapshotQuery.data,
    isPending: snapshotQuery.isPending,
    isError: snapshotQuery.isError,
    error: snapshotQuery.error,
    refetch: snapshotQuery.refetch,
  }
}
