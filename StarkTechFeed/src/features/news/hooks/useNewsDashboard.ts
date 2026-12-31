import { useQuery } from '@tanstack/react-query'
import {
  NEWS_RETENTION_MS,
  NEWS_PAGE_SIZE,
  NEWS_POLL_INTERVAL_MS,
} from '../../../shared/constants/appConfig'
import { useMemo } from 'react'
import {
  computeFacets,
  mergeNewsArticlesByUrl,
  matchesFilters,
  toNewsArticle,
} from '../repositories/newsRepository'
import { listRetainedCloudArticles } from '../repositories/newsCloudRepository'
import { fetchWorkerNewsArticles } from '../services/newsWorkerApi'
import { getNewsDateWindow, selectNewsSections } from '../utils/sections'
import { paginateNewsArticles } from '../utils/deduplication'
import type {
  NewsArticle,
  NewsDashboardSnapshot,
} from '../types'

const fetchDashboardNews = async (): Promise<NewsArticle[]> => {
  const now = new Date()
  const cutoff = new Date(now.getTime() - NEWS_RETENTION_MS)
  const [workerArticles, cloudRecords] = await Promise.all([
    fetchWorkerNewsArticles(),
    listRetainedCloudArticles(cutoff.toISOString(), now.toISOString()),
  ])
  const firestoreArticles = cloudRecords.map((record) =>
    toNewsArticle({ ...record, id: `firestore:${record.id}` }),
  )

  return mergeNewsArticlesByUrl(firestoreArticles, workerArticles)
}

export interface NewsDashboardFilters {
  category?: string
  source?: string
  search?: string
  page: number
}

export const buildNewsDashboardSnapshot = (
  records: NewsArticle[],
  filters: NewsDashboardFilters,
  now: Date,
): NewsDashboardSnapshot => {
  const nowMs = now.getTime()
  const cutoff = nowMs - NEWS_RETENTION_MS
  const recent = records.filter((record) => {
    const publishedAt = Date.parse(record.publishedAt)
    return Number.isFinite(publishedAt) && publishedAt >= cutoff && publishedAt <= nowMs
  })
  const facets = computeFacets(recent)
  const filtered = recent.filter((record) =>
    matchesFilters(record, {
      category: filters.category,
      source: filters.source,
      search: filters.search,
    }),
  )
  const allRecentArticles = [...filtered].sort(
    (left, right) =>
      Date.parse(right.publishedAt) - Date.parse(left.publishedAt),
  )
  const candidates = filtered.map((article) => ({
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
    allRecentArticles,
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
  const articlesQuery = useQuery({
    queryKey: ['news', 'dashboard-feed'],
    queryFn: fetchDashboardNews,
    staleTime: NEWS_POLL_INTERVAL_MS,
    refetchOnMount: 'always',
    refetchInterval: NEWS_POLL_INTERVAL_MS,
    refetchIntervalInBackground: true,
    retry: false,
  })
  const snapshot = useMemo(() => {
    if (!articlesQuery.data) return undefined
    return buildNewsDashboardSnapshot(
      articlesQuery.data,
      filters,
      new Date(),
    )
  }, [
    articlesQuery.data,
    filters.category,
    filters.source,
    filters.search,
    filters.page,
  ])

  return {
    snapshot,
    isPending: articlesQuery.isPending,
    isError: articlesQuery.isError,
    error: articlesQuery.error,
    refetch: articlesQuery.refetch,
  }
}
