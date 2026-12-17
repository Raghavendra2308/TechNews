import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { API_BASE_URL, fetchAllNews, type NewsFilters } from './newsApi'
import type { NewsArticle } from './news.types'

const getInterval = (value: string | undefined, fallback: number): number => {
  const interval = Number(value)
  return Number.isFinite(interval) && interval >= 1_000 ? interval : fallback
}

const REFRESH_INTERVAL_MS = getInterval(
  import.meta.env.VITE_NEWS_REFRESH_INTERVAL_MS,
  5 * 60_000,
)
const ROTATION_INTERVAL_MS = getInterval(
  import.meta.env.VITE_FEATURE_ROTATION_INTERVAL_MS,
  20_000,
)

export const useNewsDashboard = (filters: NewsFilters) => {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ['news', 'dashboard', filters],
    queryFn: () => fetchAllNews(filters),
    refetchInterval: REFRESH_INTERVAL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
    retry: 1,
  })

  useEffect(() => {
    const eventSource = new EventSource(`${API_BASE_URL}/news/events`)
    const handleNewsUpdate = () => {
      void queryClient.invalidateQueries({ queryKey: ['news', 'dashboard'] })
    }

    eventSource.addEventListener('news-updated', handleNewsUpdate)
    return () => {
      eventSource.removeEventListener('news-updated', handleNewsUpdate)
      eventSource.close()
    }
  }, [queryClient])

  const [articles, setArticles] = useState<NewsArticle[]>([])
  const [activeArticleId, setActiveArticleId] = useState<number | null>(null)
  const [isRotationPaused, setIsRotationPaused] = useState(false)
  const [isPageVisible, setIsPageVisible] = useState(
    () => document.visibilityState === 'visible',
  )
  const articlesRef = useRef(articles)
  const activePositionRef = useRef(0)

  useEffect(() => {
    const updateVisibility = () =>
      setIsPageVisible(document.visibilityState === 'visible')

    document.addEventListener('visibilitychange', updateVisibility)
    return () => document.removeEventListener('visibilitychange', updateVisibility)
  }, [])

  useEffect(() => {
    if (!query.data) {
      return
    }

    const nextArticles = query.data
    articlesRef.current = nextArticles
    setArticles(nextArticles)
    setActiveArticleId((currentId) => {
      if (currentId !== null && nextArticles.some(({ id }) => id === currentId)) {
        return currentId
      }

      const nextPosition = Math.min(
        activePositionRef.current,
        Math.max(0, nextArticles.length - 1),
      )
      return nextArticles[nextPosition]?.id ?? null
    })
  }, [query.data])

  useEffect(() => {
    if (isRotationPaused || !isPageVisible) {
      return
    }

    const timer = window.setInterval(() => {
      const currentArticles = articlesRef.current
      if (currentArticles.length < 2) {
        return
      }

      setActiveArticleId((currentId) => {
        const currentPosition = currentArticles.findIndex(
          ({ id }) => id === currentId,
        )
        const nextPosition =
          currentPosition < 0
            ? activePositionRef.current % currentArticles.length
            : (currentPosition + 1) % currentArticles.length

        activePositionRef.current = nextPosition
        return currentArticles[nextPosition].id
      })
    }, ROTATION_INTERVAL_MS)

    return () => window.clearInterval(timer)
  }, [isPageVisible, isRotationPaused])

  useEffect(() => {
    const position = articles.findIndex(({ id }) => id === activeArticleId)
    if (position >= 0) {
      activePositionRef.current = position
    }
  }, [activeArticleId, articles])

  const activeIndex = articles.findIndex(
    ({ id }) => id === activeArticleId,
  )

  return {
    ...query,
    articles,
    activeIndex: Math.max(0, activeIndex),
    isRotationPaused,
    toggleRotation: () => setIsRotationPaused((paused) => !paused),
    lastUpdated: query.dataUpdatedAt
      ? new Date(query.dataUpdatedAt)
      : undefined,
  }
}
