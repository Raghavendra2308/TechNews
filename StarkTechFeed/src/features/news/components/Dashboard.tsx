import { useCallback, useEffect, useRef, useState } from 'react'
import { FEATURE_ROTATION_INTERVAL_MS } from '../../../shared/constants/appConfig'
import { useNewsDashboard } from '../hooks/useNewsDashboard'
import { DashboardHeader, type DashboardWeather } from './DashboardHeader'
import { FeaturedStory } from './FeaturedStory'
import { LiveTicker } from './LiveTicker'
import { StarKnowledgeCard } from './StarKnowledgeCard'
import { WeatherOverviewCard } from './WeatherOverviewCard'

export function Dashboard() {
  const [featIdx, setFeatIdx] = useState(0)
  const [featuredDescriptionScrollable, setFeaturedDescriptionScrollable] = useState(false)
  const [weather, setWeather] = useState<DashboardWeather>({ status: 'loading' })
  const [weatherLocation, setWeatherLocation] = useState('')
  const locationPickerRef = useRef<(() => void) | null>(null)
  const dashboard = useNewsDashboard({ page: 1 })
  const snap = dashboard.snapshot
  const featured = snap?.featuredArticles ?? []
  const trendIds = new Set((snap?.trending ?? []).map(item => item.article.id))
  const tickerArticles = [
    ...snap?.latestArticles ?? [],
    ...(snap?.trending ?? []).map((item) => item.article),
  ].filter(
    (item, index, articles) =>
      articles.findIndex((candidate) => candidate.id === item.id) === index,
  )

  useEffect(() => {
    if (featured.length < 2 || featuredDescriptionScrollable) return
    const timer = setInterval(
      () => setFeatIdx(index => (index + 1) % featured.length),
      FEATURE_ROTATION_INTERVAL_MS,
    )
    return () => clearInterval(timer)
  }, [featured.length, featuredDescriptionScrollable])

  const move = useCallback((direction: -1 | 1) => {
    if (!featured.length) return
    setFeatIdx(index => (index + direction + featured.length) % featured.length)
  }, [featured.length])

  const registerLocationPicker = useCallback((picker: (() => void) | null) => {
    locationPickerRef.current = picker
  }, [])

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
      <div className="dashboard-stage">
        <section className="dashboard-news-slot" aria-label="Featured news">
          <DashboardHeader
            onWeatherChange={setWeather}
            onLocationChange={setWeatherLocation}
            onLocationPickerReady={registerLocationPicker}
          />
          {dashboard.isPending && !snap ? (
            <div className="dashboard-news-loading">
              <span className="dashboard-spinner" aria-hidden="true" />
              Loading the latest technology news…
            </div>
          ) : dashboard.isError && !snap ? (
            <div className="dashboard-news-loading" role="alert">
              <p>
                Shared news is temporarily unavailable
                {dashboard.error instanceof Error
                  ? `: ${dashboard.error.message}`
                  : '.'}
              </p>
              <button type="button" onClick={() => void dashboard.refetch()}>
                Try again
              </button>
            </div>
          ) : article ? (
            <FeaturedStory
              article={article}
              articleIndex={safeIdx}
              totalArticles={featured.length}
              isTrending={trendIds.has(article.id)}
              onPrevious={() => move(-1)}
              onNext={() => move(1)}
              onDescriptionScrollChange={setFeaturedDescriptionScrollable}
              canGoPrevious={featured.length > 1}
              canGoNext={featured.length > 1}
              fullBleed
            />
          ) : (
            <div
              className="dashboard-news-loading"
            >
              <p>No recent technology news yet. Scheduled updates will appear here automatically.</p>
            </div>
          )}
        </section>

        <div className="dashboard-side-stack">
          <WeatherOverviewCard
            weather={weather}
            location={weatherLocation}
            onLocationClick={() => locationPickerRef.current?.()}
          />
          <StarKnowledgeCard />
        </div>
      </div>

      <LiveTicker
        articles={tickerArticles.length > 0 ? tickerArticles : featured}
      />
    </main>
  )
}
