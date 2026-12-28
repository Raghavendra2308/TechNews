import { useCallback, useEffect, useState } from 'react'
import { FEATURE_ROTATION_INTERVAL_MS } from '../../../shared/constants/appConfig'
import {
  getHourlyDashboardBackground,
  getMillisecondsUntilNextBackground,
} from '../constants/dashboardBackgrounds'
import { useNewsDashboard } from '../hooks/useNewsDashboard'
import { DashboardHeader } from './DashboardHeader'
import { FeaturedStory } from './FeaturedStory'
import { LiveTicker } from './LiveTicker'
import { StarKnowledgeCard } from './StarKnowledgeCard'

export function Dashboard() {
  const [featIdx, setFeatIdx] = useState(0)
  const [backgroundImage, setBackgroundImage] = useState(getHourlyDashboardBackground)
  const dashboard = useNewsDashboard({ page: 1 })
  const snap = dashboard.snapshot
  const featured = snap?.featuredArticles ?? []
  const trendIds = new Set((snap?.trending ?? []).map(item => item.article.id))

  useEffect(() => {
    let interval: number | undefined
    const timeout = window.setTimeout(() => {
      setBackgroundImage(getHourlyDashboardBackground())
      interval = window.setInterval(
        () => setBackgroundImage(getHourlyDashboardBackground()),
        60 * 60 * 1_000,
      )
    }, getMillisecondsUntilNextBackground())
    return () => {
      window.clearTimeout(timeout)
      if (interval !== undefined) window.clearInterval(interval)
    }
  }, [])

  useEffect(() => {
    if (featured.length < 2) return
    const timer = setInterval(
      () => setFeatIdx(index => (index + 1) % featured.length),
      FEATURE_ROTATION_INTERVAL_MS,
    )
    return () => clearInterval(timer)
  }, [featured.length])

  const move = useCallback((direction: -1 | 1) => {
    if (!featured.length) return
    setFeatIdx(index => (index + direction + featured.length) % featured.length)
  }, [featured.length])

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.target instanceof HTMLElement &&
          event.target.closest('input,textarea,select,[contenteditable]')) return
      if (event.key === 'ArrowLeft') { event.preventDefault(); move(-1) }
      if (event.key === 'ArrowRight') { event.preventDefault(); move(1) }
    }
    addEventListener('keydown', handleKey)
    return () => removeEventListener('keydown', handleKey)
  }, [move])

  const safeIdx = Math.min(featIdx, Math.max(featured.length - 1, 0))
  const article = featured[safeIdx]

  return (
    <main className="dashboard-shell">
      <img key={backgroundImage} className="dashboard-background-image"
        src={backgroundImage} alt="" aria-hidden="true" fetchPriority="high" />
      <div className="dashboard-ambient" aria-hidden="true">
        <span className="dashboard-wave dashboard-wave--top" />
        <span className="dashboard-wave dashboard-wave--bottom" />
      </div>
      <DashboardHeader />

      <div className="dashboard-stage">
        <section className="dashboard-news-slot" aria-label="Featured news">
          {dashboard.isPending && !snap ? (
            <div className="dashboard-news-loading">
              <span className="dashboard-spinner" aria-hidden="true" />
              Loading the latest technology news…
            </div>
          ) : article ? (
            <FeaturedStory
              article={article}
              articleIndex={safeIdx}
              totalArticles={featured.length}
              isTrending={trendIds.has(article.id)}
              onPrevious={() => move(-1)}
              onNext={() => move(1)}
              canGoPrevious={featured.length > 1}
              canGoNext={featured.length > 1}
              fullBleed
            />
          ) : (
            <div className="dashboard-news-loading">
              {dashboard.sync.isFetching
                ? 'Fetching latest news…'
                : 'No featured articles yet. Refreshes every 30 minutes.'}
            </div>
          )}
        </section>

        <StarKnowledgeCard />
      </div>

      <LiveTicker
        articles={[
          ...snap?.latestArticles ?? [],
          ...(snap?.trending ?? []).map((item) => item.article),
        ].filter(
          (article, index, articles) =>
            articles.findIndex((candidate) => candidate.id === article.id) === index,
        )}
      />
    </main>
  )
}
