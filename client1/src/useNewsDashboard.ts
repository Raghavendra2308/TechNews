import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import {
  API_BASE_URL,
  DASHBOARD_PAGE_SIZE,
  fetchNewsPage,
  type NewsFilters,
} from './newsApi'
import { normalizeFeaturedArticleUrl } from './featuredRotation'

const getInterval = (value: string | undefined, fallback: number): number => {
  const interval = Number(value)
  return Number.isFinite(interval) && interval >= 1_000 ? interval : fallback
}

const REFRESH_INTERVAL_MS = getInterval(
  import.meta.env.VITE_NEWS_REFRESH_INTERVAL_MS,
  5 * 60_000,
)
const NEWS_UPDATE_DEBOUNCE_MS = 1_000
const normalizeTitleKey = (title: string): string =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

export const useNewsDashboard = (filters: NewsFilters) => {
  const queryClient = useQueryClient()
  const featuredQuery = useInfiniteQuery({
    queryKey: ['news', 'featured', filters],
    queryFn: ({ pageParam, signal }) =>
      fetchNewsPage(1, filters, signal, DASHBOARD_PAGE_SIZE, pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage, _pages, _lastPageParam, pageParams) => {
      const pagination = lastPage.featuredPagination
      const nextPage = pagination ? pagination.page + 1 : undefined
      return pagination?.hasNextPage &&
        nextPage !== undefined &&
        !pageParams.includes(nextPage)
        ? nextPage
        : undefined
    },
    staleTime: 60_000,
    refetchInterval: REFRESH_INTERVAL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
    retry: 1,
  })
  const requestedFeaturedPage = useRef<number | null>(null)
  const fetchNextFeaturedPage = useCallback(async () => {
    const pages = featuredQuery.data?.pages
    const lastPage = pages?.[pages.length - 1]
    const currentPage = lastPage?.featuredPagination?.page
    if (
      !featuredQuery.hasNextPage ||
      currentPage === undefined ||
      featuredQuery.isFetching
    ) {
      return
    }

    const nextPage = currentPage + 1
    if (requestedFeaturedPage.current === nextPage) return

    requestedFeaturedPage.current = nextPage
    try {
      await featuredQuery.fetchNextPage()
    } finally {
      if (requestedFeaturedPage.current === nextPage) {
        requestedFeaturedPage.current = null
      }
    }
  }, [
    featuredQuery.data,
    featuredQuery.fetchNextPage,
    featuredQuery.hasNextPage,
    featuredQuery.isFetching,
  ])
  useEffect(() => {
    if (
      !featuredQuery.hasNextPage ||
      featuredQuery.isFetching ||
      featuredQuery.isFetchNextPageError
    ) {
      return
    }
    void fetchNextFeaturedPage()
  }, [
    fetchNextFeaturedPage,
    featuredQuery.hasNextPage,
    featuredQuery.isFetchNextPageError,
    featuredQuery.isFetching,
  ])
  const refetchFeatured = useCallback(
    () => featuredQuery.refetch(),
    [featuredQuery.refetch],
  )

  useEffect(() => {
    const eventSource = new EventSource(`${API_BASE_URL}/news/events`)
    let updateTimer: number | undefined
    const handleNewsUpdate = () => {
      if (updateTimer !== undefined) window.clearTimeout(updateTimer)
      updateTimer = window.setTimeout(() => {
        updateTimer = undefined
        void queryClient.invalidateQueries({ queryKey: ['news', 'featured'] })
      }, NEWS_UPDATE_DEBOUNCE_MS)
    }

    eventSource.addEventListener('news-updated', handleNewsUpdate)
    return () => {
      if (updateTimer !== undefined) window.clearTimeout(updateTimer)
      eventSource.removeEventListener('news-updated', handleNewsUpdate)
      eventSource.close()
    }
  }, [queryClient])

  const firstPage = featuredQuery.data?.pages[0]
  const articles = useMemo(
    () => firstPage?.articles ?? [],
    [firstPage?.articles],
  )
  const featuredArticles = useMemo(
    () => {
      const seenIds = new Set<number>()
      const seenUrls = new Set<string>()
      const seenTitles = new Set<string>()
      const allFeatured = featuredQuery.data?.pages.flatMap(
        ({ featuredArticles: pageArticles }) => pageArticles ?? [],
      ) ?? []

      return allFeatured.filter(({ id, url, title }) => {
        if (seenIds.has(id)) return false
        const normalizedUrl = normalizeFeaturedArticleUrl(url)
        if (normalizedUrl !== null && seenUrls.has(normalizedUrl)) return false
        const normalizedTitle = normalizeTitleKey(title)
        if (normalizedTitle && seenTitles.has(normalizedTitle)) return false
        seenIds.add(id)
        if (normalizedUrl !== null) seenUrls.add(normalizedUrl)
        if (normalizedTitle) seenTitles.add(normalizedTitle)
        return true
      })
    },
    [featuredQuery.data],
  )

  return {
    ...featuredQuery,
    isPending: featuredQuery.isPending,
    isError: featuredQuery.isError && !featuredQuery.data,
    isFetchNextPageError: featuredQuery.isFetchNextPageError,
    error: featuredQuery.error,
    refetch: refetchFeatured,
    articles,
    featuredArticles,
    hasNextFeaturedPage: featuredQuery.hasNextPage ?? false,
    isFetchingFeaturedNextPage: featuredQuery.isFetchingNextPage,
    hasFeaturedNextPageError: featuredQuery.isFetchNextPageError,
    fetchNextFeaturedPage,
    refetchFeatured,
    trendingArticles: firstPage?.trending ?? [],
    latestArticleIds: firstPage?.latestArticleIds ?? [],
    lastUpdated: featuredQuery.dataUpdatedAt
      ? new Date(featuredQuery.dataUpdatedAt)
      : undefined,
  }
}
