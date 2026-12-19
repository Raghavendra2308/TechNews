import { useCallback, useEffect, useMemo, useState } from 'react'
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
export const useNewsDashboard = (filters: NewsFilters) => {
  const queryClient = useQueryClient()
  const [newsUpdateVersion, setNewsUpdateVersion] = useState(0)
  const query = useInfiniteQuery({
    queryKey: ['news', 'dashboard', filters],
    queryFn: ({ pageParam, signal }) =>
      fetchNewsPage(pageParam, filters, signal, DASHBOARD_PAGE_SIZE),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasNextPage
        ? lastPage.pagination.page + 1
        : undefined,
    staleTime: 60_000,
    refetchInterval: (currentQuery) =>
      currentQuery.state.data?.pages.length === 1
        ? REFRESH_INTERVAL_MS
        : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
    retry: 1,
  })
  const featuredQuery = useInfiniteQuery({
    queryKey: ['news', 'featured', filters],
    queryFn: ({ pageParam, signal }) =>
      fetchNewsPage(1, filters, signal, DASHBOARD_PAGE_SIZE, pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.featuredPagination?.hasNextPage
        ? lastPage.featuredPagination.page + 1
        : undefined,
    staleTime: 60_000,
    refetchInterval: (currentQuery) =>
      currentQuery.state.data?.pages.length === 1
        ? REFRESH_INTERVAL_MS
        : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
    retry: 1,
  })
  const fetchNextFeaturedPage = useCallback(
    () => featuredQuery.fetchNextPage(),
    [featuredQuery.fetchNextPage],
  )
  const refetchFeatured = useCallback(
    () => featuredQuery.refetch(),
    [featuredQuery.refetch],
  )

  useEffect(() => {
    const eventSource = new EventSource(`${API_BASE_URL}/news/events`)
    const handleNewsUpdate = () => {
      setNewsUpdateVersion((version) => version + 1)
      void queryClient.invalidateQueries({ queryKey: ['news', 'dashboard'] })
      void queryClient.invalidateQueries({ queryKey: ['news', 'featured'] })
    }

    eventSource.addEventListener('news-updated', handleNewsUpdate)
    return () => {
      eventSource.removeEventListener('news-updated', handleNewsUpdate)
      eventSource.close()
    }
  }, [queryClient])

  const articles = useMemo(
    () => query.data?.pages.flatMap(({ articles: pageArticles }) => pageArticles) ?? [],
    [query.data],
  )
  const firstPage = query.data?.pages[0]
  const featuredArticles = useMemo(
    () => {
      const seenIds = new Set<number>()
      const seenUrls = new Set<string>()
      const seenTitles = new Set<string>()
      const articles = featuredQuery.data?.pages.flatMap(
        ({ featuredArticles: pageArticles }) => pageArticles ?? [],
      ) ?? []

      return articles.filter(({ id, url, title }) => {
        if (seenIds.has(id)) return false
        const normalizedUrl = normalizeFeaturedArticleUrl(url)
        if (normalizedUrl !== null && seenUrls.has(normalizedUrl)) return false
        const normalizedTitle = title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, ' ')
          .trim()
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
    ...query,
    isPending: query.isPending || featuredQuery.isPending,
    isError: query.isError || featuredQuery.isError,
    isFetchNextPageError:
      query.isFetchNextPageError || featuredQuery.isFetchNextPageError,
    error: query.error ?? featuredQuery.error,
    refetch: () => Promise.all([query.refetch(), featuredQuery.refetch()]),
    articles,
    featuredArticles,
    newsUpdateVersion,
    hasNextFeaturedPage: featuredQuery.hasNextPage ?? false,
    isFetchingFeaturedNextPage: featuredQuery.isFetchingNextPage,
    hasFeaturedNextPageError: featuredQuery.isFetchNextPageError,
    fetchNextFeaturedPage,
    refetchFeatured,
    trendingArticles: firstPage?.trending ?? [],
    latestArticleIds: firstPage?.latestArticleIds ?? [],
    lastUpdated: Math.max(query.dataUpdatedAt, featuredQuery.dataUpdatedAt)
      ? new Date(Math.max(query.dataUpdatedAt, featuredQuery.dataUpdatedAt))
      : undefined,
  }
}
