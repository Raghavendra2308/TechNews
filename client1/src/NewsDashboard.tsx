import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNewsDashboard } from './useNewsDashboard'
import type { NewsFilters } from './newsApi'
import type { NewsArticle, NewsTrendingArticle } from './news.types'
import { FeaturedRotationHistory } from './featuredRotation'

const LATEST_PAGE_SIZE = 3
const TWO_LATEST_PAGE_SIZE = 2
const SINGLE_LATEST_PAGE_SIZE = 1
const SINGLE_CARD_MEDIA_QUERY = '(min-width: 1101px), (max-width: 680px)'
const TWO_CARD_MEDIA_QUERY = '(min-width: 681px) and (max-width: 1100px)'
const TRENDING_ROTATION_INTERVAL_MS = 10_000
const FEATURED_ROTATION_INTERVAL_MS = TRENDING_ROTATION_INTERVAL_MS
const TRENDING_TRANSITION_MS = 180
const LIVE_TICKER_ARTICLE_LIMIT = 8
const configuredLatestInterval = Number(import.meta.env.VITE_LATEST_ROTATION_INTERVAL_MS)
const LATEST_ROTATION_INTERVAL_MS =
  Number.isFinite(configuredLatestInterval) && configuredLatestInterval >= 1_000
    ? configuredLatestInterval
    : 15_000
const LOCAL_DATE_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})
const LOCAL_TIME_FORMATTER = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
})

const CATEGORY_LABELS: Record<string, string> = {
  'Artificial Intelligence': 'AI & ML',
  'Cloud & Data Centers': 'Cloud',
  'Electric Vehicles & Automotive Tech': 'EVs',
  'Fintech & Digital Payments': 'FinTech',
  'Gadgets & Cybersecurity': 'Cybersecurity',
  'Robotics & Automation': 'Robotics',
  'Semiconductors & Chips': 'Chips',
  'Space Technology': 'Space & Science',
  'Tech Business & Industry': 'Tech Business',
  'Software & Platforms': 'Software',
  'Gadgets &Consumer Electronics': 'Gadgets',
  'Technology Policy & Regulations': 'Tech Policy',
  'Telecommunications & Networks': 'Telecom',
}

const getCategoryLabel = (category: string) =>
  CATEGORY_LABELS[category] ?? category

const CATEGORY_ORDER = [
  'AI & ML',
  'Cybersecurity',
  'Gadgets',
  'Software',
  'Tech Business',
  'Space & Science',
  'Robotics',
  'EVs',
  'Chips',
  'Cloud',
  'Telecom',
  'FinTech',
  'Tech Policy',
]

const sortCategories = (categories: string[]) =>
  [...categories].sort((left, right) => {
    const leftOrder = CATEGORY_ORDER.indexOf(getCategoryLabel(left))
    const rightOrder = CATEGORY_ORDER.indexOf(getCategoryLabel(right))

    if (leftOrder < 0 && rightOrder < 0) return left.localeCompare(right)
    if (leftOrder < 0) return 1
    if (rightOrder < 0) return -1
    return leftOrder - rightOrder || left.localeCompare(right)
  })


const formatPublishedAt = (value: string): string => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Time unavailable'

  const minutes = Math.round((date.getTime() - Date.now()) / 60_000)
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  if (Math.abs(minutes) < 60) return formatter.format(minutes, 'minute')

  const hours = Math.round(minutes / 60)
  if (Math.abs(hours) < 24) return formatter.format(hours, 'hour')

  return formatter.format(Math.round(hours / 24), 'day')
}

function ArticleImage({
  article,
  variant,
  loading = 'lazy',
}: {
  article: NewsArticle
  variant: 'feature' | 'latest'
  loading?: 'eager' | 'lazy'
}) {
  const imageUrl = article.image?.trim()
  const [failedUrl, setFailedUrl] = useState<string>()

  useEffect(() => {
    setFailedUrl(undefined)
  }, [imageUrl])

  return (
    <div
      className={`overflow-hidden bg-[linear-gradient(145deg,#202b3b,#10151d_65%,#1b2635)] after:absolute after:inset-0 after:bg-[linear-gradient(135deg,transparent_35%,rgba(5,9,15,0.3))] after:content-[""] ${
        variant === 'feature'
          ? 'absolute inset-0 rounded-[inherit] [&>img]:object-center'
          : 'absolute inset-0 z-0 h-full w-full [&::after]:z-[1] [&::after]:bg-[linear-gradient(0deg,rgba(2,8,20,0.99)_0%,rgba(2,8,20,0.9)_48%,rgba(2,8,20,0.38)_100%),linear-gradient(120deg,rgba(37,131,245,0.08),transparent_58%)] [&>img]:object-cover [&>img]:object-center'
      }`}
      aria-hidden="true"
    >
      {imageUrl && failedUrl !== imageUrl ? (
        <img
          key={imageUrl}
          src={imageUrl}
          alt=""
          loading={loading}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(imageUrl)}
          className={'block h-full w-full object-cover'}
        />
      ) : (
        <span className={'absolute inset-0 bg-[radial-gradient(ellipse_at_76%_18%,rgba(37,131,245,0.18),transparent_36%),linear-gradient(135deg,#182538_0%,#111827_52%,#080b10_100%)]'} />
      )}
    </div>
  )
}

function ArticleMeta({
  article,
  className = '',
  hideDivider = false,
}: {
  article: NewsArticle
  className?: string
  hideDivider?: boolean
}) {
  return (
    <span className={`${'flex min-w-0 max-w-full flex-wrap items-center gap-3 text-[clamp(12px,0.95vw,17px)] font-normal text-[#a1aab8] tv:gap-3 tv:text-[clamp(16px,1.35vw,26px)]'} ${className}`}>
      <span className={'max-w-full [overflow-wrap:anywhere]  text-amber-400 font-semibold text-[#e4e9f0]'}>{article.source.name}</span>
      <span
        className={`${'h-[1.05em] w-px shrink-0 bg-[#495363]'} ${hideDivider ? 'hidden' : ''}`}
        aria-hidden="true"
      />
      <time className={'whitespace-nowrap font-bold text-shadow-violet-500'} dateTime={article.publishedAt}>
        {formatPublishedAt(article.publishedAt)}
      </time>
    </span>
  )
}

function LiveTicker({ articles }: { articles: NewsArticle[] }) {
  const [isPaused, setIsPaused] = useState(false)
  const tickerArticles = articles.slice(0, LIVE_TICKER_ARTICLE_LIMIT)

  if (tickerArticles.length === 0) return null

  return (
    <aside className={'fixed inset-x-0 bottom-0 z-30 flex h-[52px] min-w-0 items-stretch border-t border-[#26344a] bg-[#090d14] text-[#f8fafc] shadow-[0_-8px_24px_rgba(0,0,0,0.3)]'} aria-label="Live news ticker">
      <div className={'inline-flex shrink-0 items-center gap-2 bg-[#1264e9] px-4 text-[clamp(14px,1vw,17px)] font-extrabold text-white tv:px-5 tv:text-[22px] max-[680px]:gap-1.5 max-[680px]:px-3 max-[680px]:text-[13px]'}>
        <svg
          className={'h-[18px] w-[18px] shrink-0 tv:h-6 tv:w-6'}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
          <path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4" />
          <path d="M4.3 4.3a11 11 0 0 0 0 15.4M19.7 4.3a11 11 0 0 1 0 15.4" />
        </svg>
        <span>Live ticker</span>
      </div>
      <div className={'live-ticker-viewport group flex min-w-0 flex-1 items-center overflow-hidden'}>
        <div
          className={'live-ticker-track flex w-max items-center'}
          style={isPaused ? { animationPlayState: 'paused' } : undefined}
        >
          {[0, 1].map((copyIndex) => (
            <div
              className={'flex shrink-0 items-center gap-7 whitespace-nowrap pr-12 tv:gap-9 tv:pr-16 max-[680px]:gap-4 max-[680px]:pr-8'}
              key={copyIndex}
              aria-hidden={copyIndex === 1}
            >
              {tickerArticles.map((article, articleIndex) => (
                <span className={'inline-flex shrink-0 items-center gap-7 max-[680px]:gap-4'} key={article.id}>
                  <a
                    className={'whitespace-nowrap text-[clamp(14px,0.95vw,17px)] font-light text-[#dbe2ed] transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#7bb8ff] tv:text-[clamp(18px,1.25vw,24px)] max-[680px]:text-[13px]'}
                    href={article.url}
                    target="_blank"
                    rel="noreferrer"
                    tabIndex={copyIndex === 1 ? -1 : undefined}
                  >
                    {article.title}
                  </a>
                  {articleIndex < tickerArticles.length - 1 ? (
                    <span className={'h-[6px] w-[6px] shrink-0 rounded-full bg-[#4c8eff] tv:h-2 tv:w-2'} aria-hidden="true" />
                  ) : null}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
      <button
        className={'grid w-[52px] shrink-0 place-items-center border-l border-[#1d2938] text-[#e2e8f0] transition-colors hover:bg-[#141922] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#7bb8ff] max-[680px]:w-11 tv:w-16'}
        type="button"
        aria-label={isPaused ? 'Resume live ticker' : 'Pause live ticker'}
        aria-pressed={isPaused}
        onClick={() => setIsPaused((paused) => !paused)}
      >
        {isPaused ? (
          <svg
            className={'h-5 w-5 tv:h-6 tv:w-6'}
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M7 4.5v15l12-7.5z" />
          </svg>
        ) : (
          <svg
            className={'h-5 w-5 tv:h-6 tv:w-6'}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            aria-hidden="true"
          >
            <path d="M8 5v14M16 5v14" />
          </svg>
        )}
      </button>
    </aside>
  )
}

function FeatureStory({
  article,
  isTransitioning,
  isPaused,
  canGoPrevious,
  canGoNext,
  onPrevious,
  onNext,
  onTogglePause,
}: {
  article: NewsArticle | null
  isTransitioning: boolean
  isPaused: boolean
  canGoPrevious: boolean
  canGoNext: boolean
  onPrevious: () => void
  onNext: () => void
  onTogglePause: () => void
}) {
  if (!article) {
    return (
      <article className={'relative isolate grid grid-rows-[minmax(0,1fr)] min-h-0 flex-[1_1_65%] min-w-0 overflow-hidden rounded-xl border border-[#293442] bg-[#141922] min-[681px]:max-[860px]:min-h-[410px] min-[681px]:max-[860px]:flex-none max-[680px]:min-h-[360px] max-[680px]:flex-none short:min-h-0 tv:min-h-0'} aria-label="Featured news">
        <div className={'space-starfield'} aria-hidden="true" />
        <p className={'relative z-[2] m-auto max-w-[34ch] text-center text-[clamp(13px,0.9vw,16px)] leading-relaxed text-[#a1aab8]'}>
          No featured technology story is available from the past four days.
        </p>
      </article>
    )
  }

  return (
    <article
      className={`${'relative isolate grid grid-rows-[minmax(0,1fr)] min-h-0 flex-[1_1_65%] min-w-0 overflow-hidden rounded-xl border border-[#293442] bg-[#141922] min-[681px]:max-[860px]:min-h-[410px] min-[681px]:max-[860px]:flex-none max-[680px]:min-h-[360px] max-[680px]:flex-none short:min-h-0 tv:min-h-0'} transition-opacity duration-200 ease-out motion-reduce:transition-none ${
        isTransitioning ? 'opacity-0' : 'opacity-100'
      }`}
      data-article-id={article.id}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft' && canGoPrevious) {
          event.preventDefault()
          onPrevious()
        } else if (event.key === 'ArrowRight' && canGoNext) {
          event.preventDefault()
          onNext()
        }
      }}
    >
      <ArticleImage
        article={article}
        variant="feature"
        loading="eager"
      />
      <div className={'pointer-events-none absolute inset-0 rounded-[inherit] bg-[linear-gradient(90deg,rgba(8,11,16,0.94)_0%,rgba(8,11,16,0.74)_44%,rgba(8,11,16,0.16)_100%),linear-gradient(0deg,rgba(8,11,16,0.68),transparent_62%)] max-[680px]:bg-[linear-gradient(0deg,rgba(8,11,16,0.96),rgba(8,11,16,0.38)_88%),linear-gradient(90deg,rgba(8,11,16,0.28),transparent)]'} />
      <div className={'space-starfield'} aria-hidden="true" />
      <span className={'absolute right-[clamp(20px,1.8vw,32px)] top-[clamp(18px,1.8vw,32px)] z-[3] inline-flex items-center gap-2 rounded-full border border-[#7bb8ff]/30 bg-[#0b111c]/80 px-3 py-1 text-[clamp(12px,0.9vw,16px)] font-bold uppercase tracking-[0.12em] text-[#9bcaff] tv:right-8 tv:top-8 tv:text-[clamp(16px,1.1vw,22px)] max-[1200px]:hidden'}>
        <span className={'h-2 w-2 rounded-full bg-[#2583f5] tv:h-3 tv:w-3'} aria-hidden="true" />
        Featured story
      </span>
      <div
        className={'absolute right-[clamp(20px,1.8vw,32px)] bottom-[clamp(18px,1.8vw,32px)] z-[3] flex items-center gap-2 tv:right-8 tv:bottom-8'}
        role="group"
        aria-label="Featured story controls"
      >
        <button
          className={'grid h-11 w-11 place-items-center rounded-lg border-[0.25px] border-white/15 bg-[#080b10]/80 text-white shadow-[0_4px_14px_rgba(0,0,0,0.32)] transition-colors hover:bg-[#1b2b42] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7bb8ff] disabled:cursor-not-allowed disabled:opacity-40 tv:h-[52px] tv:w-[52px]'}
          type="button"
          aria-label="Previous featured story"
          title="Previous featured story"
          disabled={!canGoPrevious}
          onClick={onPrevious}
        >
          <svg className={'h-5 w-5 tv:h-6 tv:w-6'} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
        <button
          className={'grid h-11 w-11 place-items-center rounded-lg border-[0.25px] border-white/15 bg-[#080b10]/80 text-white shadow-[0_4px_14px_rgba(0,0,0,0.32)] transition-colors hover:bg-[#1b2b42] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7bb8ff] tv:h-[52px] tv:w-[52px]'}
          type="button"
          aria-label={isPaused ? 'Resume featured rotation' : 'Pause featured rotation'}
          title={isPaused ? 'Resume featured rotation' : 'Pause featured rotation'}
          aria-pressed={isPaused}
          onClick={onTogglePause}
        >
          {isPaused ? (
            <svg className={'h-5 w-5 tv:h-6 tv:w-6'} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="m8 5 11 7-11 7V5Z" />
            </svg>
          ) : (
            <svg className={'h-5 w-5 tv:h-6 tv:w-6'} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M8 5v14M16 5v14" />
            </svg>
          )}
        </button>
        <button
          className={'grid h-11 w-11 place-items-center rounded-lg border-[0.25px] border-white/15 bg-[#080b10]/80 text-white shadow-[0_4px_14px_rgba(0,0,0,0.32)] transition-colors hover:bg-[#1b2b42] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7bb8ff] disabled:cursor-not-allowed disabled:opacity-40 tv:h-[52px] tv:w-[52px]'}
          type="button"
          aria-label="Next featured story"
          title="Next featured story"
          disabled={!canGoNext}
          onClick={onNext}
        >
          <svg className={'h-5 w-5 tv:h-6 tv:w-6'} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </button>
      </div>
      <a
        className={'relative z-[1] col-start-1 row-start-1 flex max-h-full w-full max-w-[70%] min-h-0 min-w-0 flex-col items-start justify-end gap-[clamp(8px,1vh,14px)] p-[clamp(24px,1.8vw,32px)] focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-[-6px] focus-visible:outline-[#7bb8ff] max-[860px]:max-w-full max-[860px]:pb-[88px] max-[680px]:p-5 max-[680px]:pb-[88px] short:gap-2 tv:gap-[9px] tv:p-8'}
        href={article.url}
        target="_blank"
        rel="noreferrer"
        aria-label={`Read ${article.title} from ${article.source.name}`}
      >
        <h1
          className={`m-0 line-clamp-3 w-full min-w-0 [overflow-wrap:anywhere] font-bold leading-[1.08] tracking-[-0.02em] text-white tv:leading-[1.06] tv:tracking-[-0.01em] tv:[text-rendering:geometricPrecision] tv:[-webkit-font-smoothing:auto] tv:[backface-visibility:hidden] tv:[transform:translateZ(0)] ${
            article.title.length > 80
              ? 'text-[clamp(28px,2.3vw,44px)] max-[680px]:text-[clamp(28px,7vw,36px)] tv:text-[clamp(42px,3.5vw,68px)]'
              : 'text-[clamp(32px,3vw,58px)] max-[680px]:text-[clamp(30px,8vw,43px)] tv:text-[clamp(48px,4vw,78px)]'
          }`}
        >
          {article.title}
        </h1>
        <ArticleMeta article={article} />
      </a>
    </article>
  )
}

function TrendingPanel({
  articles: trending,
}: {
  articles: NewsTrendingArticle[]
}) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [isTransitioning, setIsTransitioning] = useState(false)

  useEffect(() => {
    if (trending.length < 2) {
      setActiveIndex(0)
      setIsTransitioning(false)
      return
    }

    let transitionTimer: number | undefined
    const rotationTimer = window.setInterval(() => {
      setIsTransitioning(true)
      transitionTimer = window.setTimeout(() => {
        setActiveIndex((index) => (index + 1) % trending.length)
        setIsTransitioning(false)
      }, TRENDING_TRANSITION_MS)
    }, TRENDING_ROTATION_INTERVAL_MS)

    return () => {
      window.clearInterval(rotationTimer)
      if (transitionTimer !== undefined) {
        window.clearTimeout(transitionTimer)
      }
    }
  }, [trending.length])

  const articleIndex = trending.length ? activeIndex % trending.length : 0
  const activeArticle = trending[articleIndex]

  return (
    <aside className={'relative isolate grid min-h-0 flex-[0_0_33%] grid-rows-[auto_minmax(0,1fr)] rounded-xl border border-[#293442] bg-[linear-gradient(145deg,#141922,#10151d)] p-[clamp(16px,1vw,20px)] max-[1100px]:min-h-[300px] max-[1100px]:basis-[34%] min-[681px]:max-[860px]:min-h-[300px] min-[681px]:max-[860px]:flex-none max-[680px]:min-h-[340px] max-[680px]:flex-none short:min-h-0 tv:grid-rows-[auto_minmax(0,1fr)] tv:px-[18px] tv:py-4'} aria-label="Trending now">
      <div className={'space-starfield space-starfield--trending'} aria-hidden="true" />
      <div className={'relative z-[2] flex shrink-0 items-center gap-[10px] border-b border-[#252d38] pb-[10px] tv:gap-4 tv:pb-4'}>
        <span className={'text-[clamp(22px,1.8vw,34px)] text-[#2583f5] tv:text-[36px]'} aria-hidden="true">✦</span>
        <div>
          <h2 className={'m-0 text-[clamp(22px,1.7vw,32px)] font-bold tracking-[-0.03em] tv:text-[clamp(28px,2.2vw,42px)]'}>Trending Now</h2>
          <p className={'mt-[4px] mb-0 text-[clamp(11px,0.78vw,14px)] font-medium text-[#a1aab8] tv:mt-1 tv:text-[clamp(14px,1.05vw,20px)]'}>
            Stories covered by 2+ sources, ranked by recency
          </p>
        </div>
      </div>
      {activeArticle ? (
        <ol className={'relative z-[2] grid min-h-0 grid-rows-[minmax(0,1fr)] list-none m-0 p-0'} aria-live="polite" aria-atomic="true">
          <li className={'min-w-0 border-t border-[#252d38]'} key={activeArticle.article.id}>
            <a
              className={`${'grid min-h-0 min-w-0 grid-cols-1 items-center px-[2px] py-[8px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#7bb8ff] tv:py-1'} transition-all duration-200 ease-out motion-reduce:transition-none ${
                isTransitioning
                  ? 'translate-y-1 opacity-0'
                  : 'translate-y-0 opacity-100'
              }`}
              href={activeArticle.article.url}
              target="_blank"
              rel="noreferrer"
            >
              <span className={'grid min-w-0 gap-[6px] tv:gap-2'}>
                <strong className={'line-clamp-2 min-w-0 [overflow-wrap:anywhere] text-[clamp(14px,1.05vw,20px)] font-bold leading-[1.2] tv:text-[clamp(26px,2.3vw,44px)] tv:leading-[1.12] tv:tracking-normal tv:[text-rendering:geometricPrecision] tv:[-webkit-font-smoothing:auto] max-[680px]:text-[15px]'}>
                  {activeArticle.article.title}
                </strong>
                <ArticleMeta
                  article={activeArticle.article}
                  className={'text-[clamp(10px,0.75vw,14px)] tv:text-[clamp(16px,1.35vw,26px)]'}
                  hideDivider
                />
                {activeArticle.sourceCoverage !== undefined ? (
                  <span className={'text-[10px] leading-none text-[#8593a9] tv:text-[clamp(12px,0.95vw,18px)]'}>
                    {activeArticle.sourceCoverage}{' '}
                    {activeArticle.sourceCoverage === 1 ? 'source' : 'sources'}
                  </span>
                ) : null}
              </span>
            </a>
          </li>
        </ol>
      ) : (
        <p className={'relative z-[2] m-auto max-w-[34ch] text-center text-[clamp(13px,0.9vw,16px)] leading-relaxed text-[#a1aab8]'}>
          No recent stories covered by 2+ sources are available.
        </p>
      )}
    </aside>
  )
}

function LatestNews({
  articles,
  page,
  pageSize,
  isLoadingMore,
}: {
  articles: NewsArticle[]
  page: number
  pageSize: number
  isLoadingMore: boolean
}) {
  const visibleArticles = articles.slice(
    page * pageSize,
    (page + 1) * pageSize,
  )

  return (
    <section className={'contents max-[1100px]:grid max-[1100px]:gap-[14px]'} aria-label="Latest news">
      <div className={'row-start-4 flex min-w-0 items-center gap-4 after:h-px after:flex-1 after:bg-[#252d38] after:content-[""] max-[1100px]:row-auto max-[680px]:gap-1 max-[680px]:after:hidden short:min-h-0'}>
        <div className={'line-clamp-none m-0 w-full min-w-0 [overflow-wrap:anywhere] whitespace-normal text-[clamp(16px,1.2vw,23px)] font-bold leading-[1.15] tracking-[-0.025em] short:text-[clamp(15px,1.1vw,18px)] cast:leading-[1.1] tv:tracking-normal tv:[text-rendering:geometricPrecision] tv:[-webkit-font-smoothing:auto] tv:[backface-visibility:hidden] tv:leading-[1.08]'}>
          <span className={'h-7 w-[5px] shrink-0 rounded-full bg-[#2583f5] tv:h-8'} aria-hidden="true" />
          <h2 className={'latest-display-type m-0 whitespace-nowrap text-[clamp(23px,1.8vw,34px)] font-semibold tracking-[-0.02em] max-[680px]:text-[19px] tv:text-[clamp(26px,1.9vw,36px)]'}>Latest News</h2>
        </div>
        {isLoadingMore ? (
          <div className={'ml-auto flex shrink-0 items-center gap-[9px] max-[680px]:gap-[5px] tv:gap-[7px]'}>
            <span className={'text-[clamp(10px,0.76vw,13px)] short:text-[10px] cast:text-base tv:text-[clamp(15px,1.25vw,24px)]'} role="status">Loading more…</span>
          </div>
        ) : null}
      </div>
      {visibleArticles.length ? (
        <div className={'row-start-5 grid min-h-0 grid-cols-3 auto-rows-fr gap-[clamp(14px,1.1vw,20px)] max-[1100px]:row-auto max-[1100px]:min-h-min max-[1100px]:grid-cols-2 max-[680px]:grid-cols-1 short:gap-3 wide:grid-cols-1 wide:grid-rows-1 wide:[&>article:nth-of-type(n+2)]:hidden tv:min-h-0 tv:grid-cols-1 tv:grid-rows-1 tv:gap-[14px]'} key={page}>
          {visibleArticles.map((article) => (
            <article className={'relative isolate h-[clamp(220px,26vh,320px)] min-h-0 min-w-0 overflow-hidden rounded-xl border border-[#2b3b50] bg-[#141922] shadow-[0_8px_24px_rgba(0,0,0,0.22)] transition-[border-color,box-shadow] hover:border-[#46658a] hover:shadow-[0_10px_28px_rgba(0,0,0,0.3)] max-[680px]:rounded-[15px] short:h-full tv:h-full'} key={article.id}>
              <ArticleImage
                article={article}
                variant="latest"
                loading="eager"
              />
              <div className={'space-starfield space-starfield--latest'} aria-hidden="true" />
              <a
                className={'absolute inset-0 z-[2] flex min-h-0 min-w-0 flex-col justify-end gap-[8px] p-[clamp(14px,1.2vw,22px)] focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-[-6px] focus-visible:outline-[#7bb8ff] short:gap-1 short:px-3 short:py-[10px] cast:gap-1 cast:px-5 cast:py-2 tv:gap-2 tv:px-5 tv:py-4'}
                href={article.url}
                target="_blank"
                rel="noreferrer"
                aria-label={`Read ${article.title} from ${article.source.name}`}
              >
                <span className={'inline-flex w-fit max-w-full self-start items-center rounded-full border border-[rgba(110,175,255,0.28)] bg-[rgba(37,131,245,0.16)] px-[10px] py-[4px] text-[clamp(10px,0.76vw,13px)] font-semibold leading-tight tracking-[0.02em] text-[#a6ceff] [overflow-wrap:anywhere] short:text-[10px] cast:px-2 cast:py-[3px] cast:text-[13px] tv:px-3 tv:py-1.5 tv:text-[clamp(17px,1.45vw,28px)]'}>
                  {article.category ? getCategoryLabel(article.category) : 'Technology'}
                </span>
                <h3
                  className={`latest-display-type line-clamp-none m-0 w-full min-w-0 [overflow-wrap:anywhere] whitespace-normal text-[clamp(16px,1.2vw,23px)] font-semibold leading-[1.22] tracking-[-0.015em] short:text-[clamp(15px,1.1vw,18px)] cast:line-clamp-2 cast:text-[clamp(18px,1.6vw,22px)] cast:leading-[1.1] tv:tracking-normal tv:[text-rendering:geometricPrecision] tv:[-webkit-font-smoothing:auto] tv:[backface-visibility:hidden] tv:leading-[1.08] ${
                    article.title.length > 140
                      ? 'text-[clamp(15px,0.95vw,18px)] cast:text-[22px] tv:text-[clamp(26px,2.1vw,40px)]'
                      : article.title.length > 90
                        ? 'text-[clamp(16px,1.05vw,20px)] cast:text-[26px] tv:text-[clamp(28px,2.3vw,44px)]'
                        : 'cast:text-[30px] tv:text-[clamp(32px,2.6vw,50px)]'
                  }`}
                >
                  {article.title}
                </h3>
                <ArticleMeta article={article} className={'gap-x-2 gap-y-1 text-[clamp(10px,0.76vw,13px)] font-medium text-[#aab7ca] [&>span:first-child]:font-medium [&>span:first-child]:text-[#dce6f2] [&>time]:font-medium [&>time]:text-[#aab7ca] short:text-[10px] cast:gap-x-2 cast:text-[13px] tv:gap-x-3 tv:text-[clamp(15px,1.25vw,24px)]'} />
              </a>
            </article>
          ))}
        </div>
      ) : (
        <p className={'m-auto text-[clamp(14px,1vw,19px)] text-[#a7b3c8]'}>No additional stories in this edition.</p>
      )}
    </section>
  )
}

export function NewsDashboard() {
  const [category, setCategory] = useState<string>()
  const [latestPage, setLatestPage] = useState(0)
  const [activeFeaturedArticle, setActiveFeaturedArticle] =
    useState<NewsArticle | null>(null)
  const [featuredNavigationHistory, setFeaturedNavigationHistory] =
    useState<NewsArticle[]>([])
  const [featuredNavigationIndex, setFeaturedNavigationIndex] = useState(-1)
  const [isFeaturedPaused, setIsFeaturedPaused] = useState(false)
  const [hasPendingFeaturedNext, setHasPendingFeaturedNext] = useState(false)
  const [featuredHistoryVersion, setFeaturedHistoryVersion] = useState(0)
  const [isFeaturedRotationComplete, setIsFeaturedRotationComplete] =
    useState(false)
  const [isCheckingForNewFeatured, setIsCheckingForNewFeatured] =
    useState(false)
  const [isFeaturedTransitioning, setIsFeaturedTransitioning] = useState(false)
  const [pendingLatestPage, setPendingLatestPage] = useState<number | null>(null)
  const [categories, setCategories] = useState<string[]>([])
  const [clockTime, setClockTime] = useState(() => new Date())
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [fullscreenError, setFullscreenError] = useState('')
  const [latestPageSize, setLatestPageSize] = useState(() => {
    if (window.matchMedia(SINGLE_CARD_MEDIA_QUERY).matches) {
      return SINGLE_LATEST_PAGE_SIZE
    }
    if (window.matchMedia(TWO_CARD_MEDIA_QUERY).matches) {
      return TWO_LATEST_PAGE_SIZE
    }
    return LATEST_PAGE_SIZE
  })
  const dashboardRef = useRef<HTMLElement>(null)
  const categoryNavRef = useRef<HTMLDivElement>(null)
  const featuredHistoryRef = useRef(new FeaturedRotationHistory())
  const featuredCycleRef = useRef(0)
  const latestNavigationGenerationRef = useRef(0)
  const pageNavigationRef = useRef(false)
  useEffect(() => {
    const updateFullscreenState = () => {
      setIsFullscreen(document.fullscreenElement === dashboardRef.current)
    }
    document.addEventListener('fullscreenchange', updateFullscreenState)
    updateFullscreenState()
    return () => document.removeEventListener('fullscreenchange', updateFullscreenState)
  }, [])
  useEffect(() => {
    const singleCardQuery = window.matchMedia(SINGLE_CARD_MEDIA_QUERY)
    const twoCardQuery = window.matchMedia(TWO_CARD_MEDIA_QUERY)
    const updateLatestPageSize = () => {
      setLatestPageSize(
        singleCardQuery.matches
          ? SINGLE_LATEST_PAGE_SIZE
          : twoCardQuery.matches
            ? TWO_LATEST_PAGE_SIZE
            : LATEST_PAGE_SIZE,
      )
    }
    singleCardQuery.addEventListener('change', updateLatestPageSize)
    twoCardQuery.addEventListener('change', updateLatestPageSize)
    updateLatestPageSize()
    return () => {
      singleCardQuery.removeEventListener('change', updateLatestPageSize)
      twoCardQuery.removeEventListener('change', updateLatestPageSize)
    }
  }, [])
  const filters = useMemo<NewsFilters>(
    () => (category ? { category } : {}),
    [category],
  )
  const {
    data,
    articles,
    featuredArticles,
    hasNextFeaturedPage,
    isFetchingFeaturedNextPage,
    hasFeaturedNextPageError,
    fetchNextFeaturedPage,
    refetchFeatured,
    trendingArticles,
    isPending,
    isError,
    isFetchNextPageError,
    isFetchingNextPage,
    hasNextPage,
    error,
    isFetching,
    refetch,
    fetchNextPage,
    lastUpdated,
    newsUpdateVersion,
  } = useNewsDashboard(filters)
  const unseenFeaturedArticles = useMemo(
    () => featuredHistoryRef.current.getUnseen(featuredArticles),
    [featuredArticles, featuredHistoryVersion],
  )
  const featuredArticle = activeFeaturedArticle
  const hasFeedError = isError || isFetchNextPageError
  const featuredCategoryLabel = featuredArticle?.category
    ? getCategoryLabel(featuredArticle.category)
    : undefined
  const canGoToPreviousFeatured = featuredNavigationIndex > 0
  const canGoToNextFeatured =
    featuredNavigationIndex < featuredNavigationHistory.length - 1 ||
    unseenFeaturedArticles.length > 0 ||
    (!hasPendingFeaturedNext &&
      !isFetchingFeaturedNextPage &&
      !isCheckingForNewFeatured &&
      ((hasNextFeaturedPage && !hasFeaturedNextPageError) ||
        !isFeaturedRotationComplete))

  const markFeaturedAsDisplayed = useCallback((article: NewsArticle) => {
    if (featuredHistoryRef.current.markDisplayed(article)) {
      setFeaturedHistoryVersion((version) => version + 1)
    }
  }, [])

  useEffect(() => {
    featuredCycleRef.current += 1
    featuredHistoryRef.current.reset()
    setFeaturedHistoryVersion((version) => version + 1)
    setActiveFeaturedArticle(null)
    setFeaturedNavigationHistory([])
    setFeaturedNavigationIndex(-1)
    setIsFeaturedPaused(false)
    setHasPendingFeaturedNext(false)
    setIsFeaturedRotationComplete(false)
    setIsCheckingForNewFeatured(false)
  }, [category])

  useEffect(() => {
    if (activeFeaturedArticle) return
    const firstUnseenArticle = featuredHistoryRef.current.getUnseen(
      featuredArticles,
    )[0]
    if (!firstUnseenArticle) return

    markFeaturedAsDisplayed(firstUnseenArticle)
    setActiveFeaturedArticle(firstUnseenArticle)
    setFeaturedNavigationHistory([firstUnseenArticle])
    setFeaturedNavigationIndex(0)
  }, [
    activeFeaturedArticle,
    featuredArticles,
    featuredHistoryVersion,
    markFeaturedAsDisplayed,
  ])

  useEffect(() => {
    if (unseenFeaturedArticles.length > 0) {
      setIsFeaturedRotationComplete(false)
    }
  }, [unseenFeaturedArticles.length])

  useEffect(() => {
    if (
      !hasNextFeaturedPage ||
      isFetchingFeaturedNextPage ||
      hasFeaturedNextPageError ||
      unseenFeaturedArticles.length > 5
    ) {
      return
    }

    void fetchNextFeaturedPage()
  }, [
    fetchNextFeaturedPage,
    hasNextFeaturedPage,
    hasFeaturedNextPageError,
    isFetchingFeaturedNextPage,
    unseenFeaturedArticles.length,
  ])

  const checkForNewFeaturedArticles = useCallback(async () => {
    const cycle = featuredCycleRef.current
    setIsCheckingForNewFeatured(true)
    try {
      const result = await refetchFeatured()
      if (cycle !== featuredCycleRef.current) return
      if (result.isError) {
        setIsFeaturedRotationComplete(true)
        return
      }

      const refreshedArticles = result.data?.pages.flatMap(
        ({ featuredArticles: pageArticles }) => pageArticles ?? [],
      ) ?? []
      const hasMorePages =
        result.data?.pages.at(-1)?.featuredPagination?.hasNextPage ?? false
      const hasUnseenArticles =
        featuredHistoryRef.current.getUnseen(refreshedArticles).length > 0

      setIsFeaturedRotationComplete(!hasMorePages && !hasUnseenArticles)
    } catch (error) {
      console.error('Featured news refresh failed:', error)
      if (cycle === featuredCycleRef.current) {
        setIsFeaturedRotationComplete(true)
      }
    } finally {
      if (cycle === featuredCycleRef.current) {
        setIsCheckingForNewFeatured(false)
      }
    }
  }, [refetchFeatured])

  const navigateToPreviousFeatured = useCallback(() => {
    if (featuredNavigationIndex <= 0) return

    const previousIndex = featuredNavigationIndex - 1
    const previousArticle = featuredNavigationHistory[previousIndex]
    if (!previousArticle) return

    setIsFeaturedPaused(true)
    setIsFeaturedTransitioning(false)
    setFeaturedNavigationIndex(previousIndex)
    setActiveFeaturedArticle(previousArticle)
  }, [featuredNavigationHistory, featuredNavigationIndex])

  const navigateToNextFeatured = useCallback(() => {
    setIsFeaturedPaused(true)
    setIsFeaturedTransitioning(false)

    if (featuredNavigationIndex < featuredNavigationHistory.length - 1) {
      const nextIndex = featuredNavigationIndex + 1
      const nextArticle = featuredNavigationHistory[nextIndex]
      if (!nextArticle) return

      setFeaturedNavigationIndex(nextIndex)
      setActiveFeaturedArticle(nextArticle)
      return
    }

    const nextUnseenArticle = unseenFeaturedArticles[0]
    if (nextUnseenArticle) {
      markFeaturedAsDisplayed(nextUnseenArticle)
      setFeaturedNavigationHistory((history) => [
        ...history.slice(0, featuredNavigationIndex + 1),
        nextUnseenArticle,
      ])
      setFeaturedNavigationIndex(featuredNavigationIndex + 1)
      setActiveFeaturedArticle(nextUnseenArticle)
      setHasPendingFeaturedNext(false)
      return
    }

    if (
      hasPendingFeaturedNext ||
      isFetchingFeaturedNextPage ||
      isCheckingForNewFeatured
    ) {
      return
    }

    if (hasNextFeaturedPage && !hasFeaturedNextPageError) {
      setHasPendingFeaturedNext(true)
      void fetchNextFeaturedPage()
    } else if (!isFeaturedRotationComplete) {
      setHasPendingFeaturedNext(true)
      void checkForNewFeaturedArticles()
    }
  }, [
    checkForNewFeaturedArticles,
    featuredNavigationHistory,
    featuredNavigationIndex,
    fetchNextFeaturedPage,
    hasFeaturedNextPageError,
    hasNextFeaturedPage,
    hasPendingFeaturedNext,
    isCheckingForNewFeatured,
    isFetchingFeaturedNextPage,
    isFeaturedRotationComplete,
    markFeaturedAsDisplayed,
    unseenFeaturedArticles,
  ])

  useEffect(() => {
    if (!hasPendingFeaturedNext) return

    const nextUnseenArticle = unseenFeaturedArticles[0]
    if (nextUnseenArticle) {
      markFeaturedAsDisplayed(nextUnseenArticle)
      setFeaturedNavigationHistory((history) => [
        ...history.slice(0, featuredNavigationIndex + 1),
        nextUnseenArticle,
      ])
      setFeaturedNavigationIndex(featuredNavigationIndex + 1)
      setActiveFeaturedArticle(nextUnseenArticle)
      setIsFeaturedTransitioning(false)
      setHasPendingFeaturedNext(false)
      return
    }

    if (
      (hasFeaturedNextPageError || isFeaturedRotationComplete) &&
      !isCheckingForNewFeatured &&
      !isFetchingFeaturedNextPage
    ) {
      setHasPendingFeaturedNext(false)
    }
  }, [
    featuredNavigationIndex,
    hasFeaturedNextPageError,
    hasPendingFeaturedNext,
    isCheckingForNewFeatured,
    isFetchingFeaturedNextPage,
    isFeaturedRotationComplete,
    markFeaturedAsDisplayed,
    unseenFeaturedArticles,
  ])

  useEffect(() => {
    const hasForwardHistory =
      featuredNavigationIndex < featuredNavigationHistory.length - 1
    if (
      !activeFeaturedArticle ||
      (isFeaturedRotationComplete && !hasForwardHistory) ||
      isCheckingForNewFeatured ||
      isFeaturedPaused ||
      hasPendingFeaturedNext
    ) {
      setIsFeaturedTransitioning(false)
      return
    }

    let transitionTimer: number | undefined
    const rotationTimer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return

      const nextHistoryArticle =
        featuredNavigationHistory[featuredNavigationIndex + 1]
      const nextUnseenArticle = nextHistoryArticle
        ? undefined
        : unseenFeaturedArticles[0]
      if (!nextHistoryArticle && !nextUnseenArticle) {
        if (hasNextFeaturedPage) {
          if (!isFetchingFeaturedNextPage && !hasFeaturedNextPageError) {
            void fetchNextFeaturedPage()
          }
        } else {
          void checkForNewFeaturedArticles()
        }
        return
      }

      setIsFeaturedTransitioning(true)
      transitionTimer = window.setTimeout(() => {
        if (nextHistoryArticle) {
          setFeaturedNavigationIndex(featuredNavigationIndex + 1)
          setActiveFeaturedArticle(nextHistoryArticle)
        } else if (nextUnseenArticle) {
          markFeaturedAsDisplayed(nextUnseenArticle)
          setFeaturedNavigationHistory((history) => [
            ...history.slice(0, featuredNavigationIndex + 1),
            nextUnseenArticle,
          ])
          setFeaturedNavigationIndex(featuredNavigationIndex + 1)
          setActiveFeaturedArticle(nextUnseenArticle)
        }
        setIsFeaturedTransitioning(false)
      }, TRENDING_TRANSITION_MS)
    }, FEATURED_ROTATION_INTERVAL_MS)

    return () => {
      window.clearInterval(rotationTimer)
      if (transitionTimer !== undefined) {
        window.clearTimeout(transitionTimer)
      }
    }
  }, [
    activeFeaturedArticle,
    checkForNewFeaturedArticles,
    featuredNavigationHistory,
    featuredNavigationIndex,
    fetchNextFeaturedPage,
    hasFeaturedNextPageError,
    hasNextFeaturedPage,
    hasPendingFeaturedNext,
    isCheckingForNewFeatured,
    isFetchingFeaturedNextPage,
    isFeaturedPaused,
    isFeaturedRotationComplete,
    markFeaturedAsDisplayed,
    unseenFeaturedArticles,
  ])

  useEffect(() => {
    let minuteInterval: number | undefined
    const firstTick = window.setTimeout(() => {
      const updateClock = () => setClockTime(new Date())
      updateClock()
      minuteInterval = window.setInterval(updateClock, 60_000)
    }, 60_000 - (Date.now() % 60_000))

    return () => {
      window.clearTimeout(firstTick)
      if (minuteInterval !== undefined) {
        window.clearInterval(minuteInterval)
      }
    }
  }, [])

  useEffect(() => {
    if (category) return
    setCategories(
      sortCategories([...new Set(
        (data?.pages[0]?.facets?.categories ??
          articles.map(({ category: articleCategory }) => articleCategory))
          .filter((value): value is string => Boolean(value) && value !== 'General'),
      )]),
    )
  }, [articles, category, data])

  useEffect(() => {
    const categoryNav = categoryNavRef.current
    if (!categoryNav || !featuredCategoryLabel) return

    const featuredCategoryButton = [
      ...categoryNav.querySelectorAll<HTMLButtonElement>('button'),
    ].find((button) => button.textContent?.trim() === featuredCategoryLabel)
    if (!featuredCategoryButton) return

    const navBounds = categoryNav.getBoundingClientRect()
    const buttonBounds = featuredCategoryButton.getBoundingClientRect()
    if (
      buttonBounds.left >= navBounds.left - 1 &&
      buttonBounds.right <= navBounds.right + 1
    ) {
      return
    }

    featuredCategoryButton.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
      block: 'nearest',
      inline: 'center',
    })
  }, [categories, featuredCategoryLabel])

  useEffect(() => {
    latestNavigationGenerationRef.current += 1
    pageNavigationRef.current = false
    setLatestPage(0)
    setPendingLatestPage(null)
  }, [category, newsUpdateVersion])

  const latestArticles = articles
  const totalArticles = data?.pages[0]?.pagination.total ?? articles.length
  const pageCount = Math.ceil(totalArticles / latestPageSize)
  const hasVisibleNews =
    featuredArticle !== null || trendingArticles.length > 0 || articles.length > 0
  const navigateLatestPage = useCallback(
    async (requestedPage: number) => {
      if (pageCount < 1 || pageNavigationRef.current) return

      const generation = latestNavigationGenerationRef.current
      const targetPage = ((requestedPage % pageCount) + pageCount) % pageCount
      pageNavigationRef.current = true
      setPendingLatestPage(targetPage)

      try {
        let loadedArticles = articles
        let loadedLatestCount = loadedArticles.length

        let canLoadMore = hasNextPage

        while (
          loadedLatestCount < (targetPage + 1) * latestPageSize &&
          canLoadMore
        ) {
          if (generation !== latestNavigationGenerationRef.current) return

          const result = await fetchNextPage()
          if (generation !== latestNavigationGenerationRef.current) return
          if (result.isFetchNextPageError || !result.data) return

          const nextArticles = result.data.pages.flatMap(
            ({ articles: pageArticles }) => pageArticles,
          )
          if (nextArticles.length <= loadedArticles.length) {
            canLoadMore = false
            break
          }

          loadedArticles = nextArticles
          loadedLatestCount = loadedArticles.length
          canLoadMore =
            result.data.pages.at(-1)?.pagination.hasNextPage ?? false
        }

        if (generation === latestNavigationGenerationRef.current) {
          setLatestPage(targetPage)
          setPendingLatestPage(null)
        }
      } finally {
        if (generation === latestNavigationGenerationRef.current) {
          pageNavigationRef.current = false
        }
      }
    },
    [
      articles,
      fetchNextPage,
      hasNextPage,
      pageCount,
      latestPageSize,
    ],
  )
  const isPageVisible = () =>
    typeof document === 'undefined' || document.visibilityState === 'visible'

  useEffect(() => {
    setLatestPage((page) => Math.min(page, Math.max(0, pageCount - 1)))
  }, [pageCount])

  useEffect(() => {
    if (pageCount <= 1) return

    const timer = window.setInterval(() => {
      if (isPageVisible() && !isFetchingNextPage) {
        void navigateLatestPage((latestPage + 1) % pageCount)
      }
    }, LATEST_ROTATION_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [
    isFetchingNextPage,
    latestPage,
    navigateLatestPage,
    pageCount,
  ])

  const toggleFullscreen = async () => {
    setFullscreenError('')
    try {
      if (document.fullscreenElement === dashboardRef.current) {
        await document.exitFullscreen()
      } else if (dashboardRef.current?.requestFullscreen) {
        await dashboardRef.current.requestFullscreen()
      } else {
        setFullscreenError('Fullscreen is not supported by this browser.')
      }
    } catch {
      setFullscreenError('Could not change fullscreen mode. Check your browser settings.')
    }
  }

  return (
    <main ref={dashboardRef} className={'relative mx-auto grid h-[100dvh] min-h-screen w-full max-w-[2560px] grid-rows-[auto_auto_minmax(min-content,1.1fr)_auto_minmax(min-content,0.55fr)_auto] gap-[clamp(12px,1.25vh,18px)] overflow-visible bg-[linear-gradient(145deg,#080b10_0%,#111827_100%)] px-[clamp(22px,2.4vw,46px)] pb-[60px] text-[#f8fafc] [font-family:Inter,"Segoe_UI",Arial,sans-serif] [font-size:16px] [font-synthesis:none] [font-variant-numeric:tabular-nums] [font-optical-sizing:auto] [text-rendering:optimizeLegibility] [-webkit-font-smoothing:antialiased] [-moz-osx-font-smoothing:grayscale] max-[1100px]:h-auto max-[1100px]:grid-rows-[auto_auto_auto_auto_auto] max-[680px]:gap-[14px] max-[680px]:px-[14px] max-[680px]:pb-[60px] short:h-[100dvh] short:min-h-0 short:grid-rows-[64px_42px_minmax(0,1.35fr)_34px_minmax(0,0.75fr)_0px] short:gap-2 short:overflow-hidden short:px-8 short:pb-[60px] tv:h-[100dvh] tv:min-h-0 tv:max-h-[100dvh] tv:grid-rows-[64px_44px_minmax(0,1.4fr)_36px_minmax(190px,0.5fr)_0px] tv:gap-[10px] tv:overflow-hidden tv:px-[clamp(24px,1.8vw,34px)] tv:pb-[60px]'}>
      <header className={'sticky top-0 z-20 row-start-1 -mx-[clamp(22px,2.4vw,46px)] flex min-h-[52px] items-center justify-between gap-5 border-b border-[#1d2938] bg-gradient-to-r from-[#16243a] via-[#111827] to-[#16243a] px-[clamp(22px,2.4vw,46px)] backdrop-blur-sm max-[1100px]:static max-[1100px]:row-auto max-[1100px]:grid max-[1100px]:grid-cols-[minmax(0,1fr)_auto] max-[1100px]:grid-rows-[auto_auto] max-[1100px]:gap-y-[10px] max-[680px]:-mx-[14px] max-[680px]:grid-cols-[minmax(0,1fr)_auto] max-[680px]:px-[14px] short:-mx-8 short:min-h-0 short:px-8 tv:-mx-[clamp(24px,1.8vw,34px)] tv:min-h-0 tv:gap-[18px] tv:px-[clamp(24px,1.8vw,34px)]'}>
        <a className={'flex min-w-0 items-center gap-3 whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#7bb8ff] max-[1100px]:gap-2 max-[680px]:gap-[6px] tv:gap-3'} href="/" aria-label="TechFeed by Star Knowledge home">
          <img
            className={'h-16 w-auto max-w-[260px] shrink-0 object-contain max-[1100px]:h-10 max-[680px]:h-9 tv:h-16'}
            src="/star-knowledge-logo.png"
            alt="Star Knowledge"
          />
          <span className={'animate-brand-gradient bg-[linear-gradient(110deg,#f8fafc_0%,#a8cfff_30%,#2583f5_55%,#e98b9b_76%,#f8fafc_100%)] bg-[length:200%_100%] bg-clip-text text-[clamp(25px,2.25vw,36px)] font-bold tracking-[-0.045em] text-transparent max-[680px]:text-[22px] tv:text-[clamp(34px,2.6vw,50px)] tv:tracking-normal tv:[text-rendering:geometricPrecision]'}>TechFeed</span>
        </a>
        <div className={'ml-auto flex min-w-0 items-center gap-4 max-[1100px]:col-span-full max-[1100px]:row-start-2 max-[1100px]:m-0 max-[1100px]:w-full max-[1100px]:max-w-none max-[1100px]:justify-end max-[1100px]:gap-2 max-[680px]:h-auto max-[680px]:min-h-[42px]'}>
          <time className={'flex shrink-0 items-center gap-2 whitespace-nowrap leading-none'} dateTime={clockTime.toISOString()}>
            <span className={'text-[clamp(15px,1.1vw,20px)] font-bold text-[#d3d9e2] tv:text-[clamp(22px,1.55vw,30px)]'}>
              {LOCAL_DATE_FORMATTER.format(clockTime)}
            </span>
            <span className={'text-[clamp(14px,1vw,18px)] text-[#657388] tv:text-[clamp(18px,1.3vw,24px)]'} aria-hidden="true">
              |
            </span>
            <span className={'text-[clamp(15px,1.05vw,19px)] font-bold text-[#e2e8f0] tv:text-[clamp(22px,1.55vw,30px)]'}>
              {LOCAL_TIME_FORMATTER.format(clockTime)}
            </span>
          </time>
          <span
            className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-full border border-[#ff364c] bg-transparent px-3 text-[15px] font-bold tracking-[0.04em] text-[#ff4057] max-[680px]:h-8 max-[680px]:px-[10px] max-[680px]:text-[13px] tv:h-11 tv:px-4 tv:text-[clamp(18px,1.25vw,24px)] ${hasFeedError ? 'border-[#a84955] bg-[#24161b] text-[#f0cbd1]' : ''}`}
            role="status"
            aria-label={hasFeedError ? 'News feed issue' : 'News feed live'}
          >
            <span
              className={`${'h-[9px] w-[9px] rounded-full bg-[#ff364c] max-[680px]:h-2 max-[680px]:w-2 tv:h-3 tv:w-3'} ${
                hasFeedError ? 'bg-[#e56a7b]' : 'animate-pulse'
              }`}
              aria-hidden="true"
            />
            {hasFeedError ? 'FEED ISSUE' : 'LIVE'}
          </span>
          <button
            className={'inline-flex h-9 shrink-0 items-center gap-2 rounded-md border border-[#35445a] bg-[#141d2a] px-3 text-sm font-semibold text-[#dce6f2] transition-colors hover:bg-[#202d3f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7bb8ff] max-[680px]:h-8 max-[680px]:w-9 max-[680px]:justify-center max-[680px]:px-0 tv:h-11 tv:px-4 tv:text-lg'}
            type="button"
            aria-label="Toggle fullscreen"
            aria-pressed={isFullscreen}
            title="Fullscreen"
            onClick={() => void toggleFullscreen()}
          >
            <svg className={'h-[18px] w-[18px] shrink-0'} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              {isFullscreen ? (
                <path d="M8 3v5H3m13-5v5h5M3 16h5v5m13-5h-5v5" />
              ) : (
                <path d="M3 8V3h5m8 0h5v5M3 16v5h5m13-5v5h-5" />
              )}
            </svg>
          </button>
          {fullscreenError ? (
            <span className={'text-xs text-[#f0cbd1]'} role="alert">{fullscreenError}</span>
          ) : null}
        </div>
      </header>

      <nav className={'row-start-2 flex min-w-0 items-center gap-2 border-b border-[#1d2938] max-[1100px]:row-auto max-[680px]:-mx-[14px] max-[680px]:px-1 short:min-h-0'} aria-label="Technology news categories">
        <button
          className={'grid h-9 w-8 shrink-0 place-items-center rounded-md border border-[#252d38] bg-[#141922] text-[22px] leading-[0.8] text-[#a1aab8] transition-colors hover:bg-[#1b2431] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#7bb8ff] max-[1100px]:h-9 max-[1100px]:w-[32px] tv:hidden'}
          type="button"
          aria-label="Scroll categories left"
          onClick={() => categoryNavRef.current?.scrollBy({ left: -560, behavior: 'smooth' })}
        >
          ‹
        </button>
        <div
          className={'flex min-h-[48px] min-w-0 flex-1 items-center justify-between gap-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-[1100px]:min-h-[48px] max-[680px]:px-0 short:min-h-0 tv:min-h-0 tv:gap-1'}
          ref={categoryNavRef}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
            const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button')]
            const currentIndex = buttons.findIndex(
              (button) => button === event.currentTarget.ownerDocument.activeElement,
            )
            const nextIndex = currentIndex + (event.key === 'ArrowRight' ? 1 : -1)
            if (currentIndex >= 0 && buttons[nextIndex]) {
              event.preventDefault()
              buttons[nextIndex].focus()
            }
          }}
        >
          <button
            className={`${'flex min-h-[34px] shrink-0 items-center justify-center whitespace-nowrap rounded-md border border-transparent px-[clamp(8px,0.8vw,12px)] text-[clamp(13px,0.95vw,16px)] font-semibold text-[#d3d9e2] transition-colors duration-150 hover:bg-[#141922] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#7bb8ff] max-[1100px]:min-h-9 max-[1100px]:rounded-md max-[1100px]:px-[10px] max-[680px]:px-[9px] short:min-h-8 tv:min-h-10 tv:px-[clamp(8px,0.65vw,12px)] tv:text-[clamp(16px,1.25vw,24px)]'} ${!category ? 'border-[#2583f5] bg-[#0875ed] text-white' : ''}`}
            type="button"
            aria-pressed={!category}
            onClick={() => setCategory(undefined)}
          >
            All
          </button>
          {categories.map((value) => (
            <button
              className={`${'flex min-h-[34px] shrink-0 items-center justify-center whitespace-nowrap rounded-md border border-transparent px-[clamp(8px,0.8vw,12px)] text-[clamp(13px,0.95vw,16px)] font-semibold text-[#d3d9e2] transition-colors duration-150 hover:bg-[#141922] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#7bb8ff] max-[1100px]:min-h-9 max-[1100px]:rounded-md max-[1100px]:px-[10px] max-[680px]:px-[9px] short:min-h-8 tv:min-h-10 tv:px-[clamp(8px,0.65vw,12px)] tv:text-[clamp(16px,1.25vw,24px)]'} ${
                category === value ? 'border-[#2583f5] bg-[#0875ed] text-white' : ''
              } ${
                featuredArticle?.category &&
                getCategoryLabel(featuredArticle.category) === getCategoryLabel(value)
                  ? 'relative after:absolute after:inset-x-2 after:bottom-0 after:h-[2px] after:rounded-full after:bg-[#7bb8ff] after:content-[""]'
                  : ''
              }`}
              type="button"
              key={value}
              aria-pressed={category === value}
              aria-current={
                featuredArticle?.category &&
                getCategoryLabel(featuredArticle.category) === getCategoryLabel(value)
                  ? 'true'
                  : undefined
              }
              onClick={() => setCategory(value)}
            >
              {getCategoryLabel(value)}
            </button>
          ))}
        </div>
        <button
          className={'grid h-9 w-8 shrink-0 place-items-center rounded-md border border-[#252d38] bg-[#141922] text-[22px] leading-[0.8] text-[#a1aab8] transition-colors hover:bg-[#1b2431] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#7bb8ff] max-[1100px]:h-9 max-[1100px]:w-[32px] tv:hidden'}
          type="button"
          aria-label="Scroll categories right"
          onClick={() => categoryNavRef.current?.scrollBy({ left: 560, behavior: 'smooth' })}
        >
          ›
        </button>
      </nav>

      {hasFeedError ? (
        <div className={'absolute right-[clamp(22px,2.4vw,46px)] left-[clamp(22px,2.4vw,46px)] top-[16%] z-[5] flex items-center justify-between gap-4 rounded-lg border border-[#74404a] bg-[#24161b] px-4 py-[11px] text-sm text-[#f0cbd1] tv:text-[20px]'} role="alert">
          <span>
            News feed unavailable: {error instanceof Error ? error.message : 'check the API connection.'}
          </span>
          <button
            className={'rounded-lg border border-[#315d91] bg-[#172a40] px-[13px] py-2 font-semibold text-[#dceaff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7bb8ff]'}
            type="button"
            onClick={() => {
              if (isFetchNextPageError && pendingLatestPage !== null) {
                void navigateLatestPage(pendingLatestPage)
              } else {
                void refetch()
              }
            }}
          >
            Retry
          </button>
        </div>
      ) : null}

      {isPending ? (
        <div className={'row-span-3 row-start-3 grid min-h-0 grid-cols-[2.3fr_1fr] grid-rows-[1.4fr_1fr] gap-[18px] max-[1100px]:row-auto max-[1100px]:min-h-[540px] max-[680px]:min-h-[760px] max-[680px]:grid-cols-1 max-[680px]:grid-rows-[330px_280px_170px]'} aria-busy="true" aria-label="Loading news">
          <div className={`${'rounded-2xl border border-[#252d38] bg-[linear-gradient(100deg,#141922,#1b2431,#141922)] [background-size:200%_100%] animate-shimmer'} ${'row-span-2'} max-[680px]:col-start-1 max-[680px]:row-auto`} />
          <div className={`${'rounded-2xl border border-[#252d38] bg-[linear-gradient(100deg,#141922,#1b2431,#141922)] [background-size:200%_100%] animate-shimmer'} ${'col-start-2'} max-[680px]:col-start-1 max-[680px]:row-auto`} />
          <div className={`${'rounded-2xl border border-[#252d38] bg-[linear-gradient(100deg,#141922,#1b2431,#141922)] [background-size:200%_100%] animate-shimmer'} ${'col-start-2 row-start-2'} max-[680px]:col-start-1 max-[680px]:row-auto`} />
        </div>
      ) : hasVisibleNews ? (
        <>
          <section className={'row-start-3 flex min-h-[480px] items-stretch gap-[clamp(16px,1.5vw,28px)] max-[1100px]:row-auto max-[1100px]:min-h-[520px] min-[681px]:max-[860px]:min-h-0 min-[681px]:max-[860px]:flex-col max-[680px]:min-h-0 max-[680px]:flex-col max-[680px]:items-stretch short:min-h-0 tv:min-h-0 tv:gap-4'} aria-label="Featured and trending news">
            <FeatureStory
              article={featuredArticle}
              isTransitioning={isFeaturedTransitioning}
              isPaused={isFeaturedPaused}
              canGoPrevious={canGoToPreviousFeatured}
              canGoNext={canGoToNextFeatured}
              onPrevious={navigateToPreviousFeatured}
              onNext={navigateToNextFeatured}
              onTogglePause={() =>
                setIsFeaturedPaused((paused) => !paused)
              }
            />
            <TrendingPanel articles={trendingArticles} />
          </section>
          <LatestNews
            articles={latestArticles}
            page={latestPage}
            pageSize={latestPageSize}
            isLoadingMore={isFetchingNextPage}
          />
        </>
      ) : !isError ? (
        <section className={'row-span-3 row-start-3 grid content-center justify-items-center gap-[10px] text-center max-[1100px]:row-auto'}>
          <span className={'text-[60px] text-[#8fb8e8]'} aria-hidden="true">⌁</span>
          <h1 className={'m-0 text-[clamp(26px,2vw,40px)] tv:text-[52px]'}>
            {category ? 'No news in this category' : 'No news available right now'}
          </h1>
          <p className={'m-0 font-medium text-[#a7b3c8] tv:text-[24px]'}>
            New stories will appear here when the feed updates.
          </p>
          {category ? (
            <button className={'rounded-lg border border-[#315d91] bg-[#172a40] px-[13px] py-2 font-semibold text-[#dceaff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7bb8ff]'} type="button" onClick={() => setCategory(undefined)}>View all news</button>
          ) : null}
        </section>
      ) : null}

      <footer className={'row-start-6 flex min-h-[18px] items-center justify-between text-[clamp(10px,0.76vw,14px)] text-[#8795aa] max-[1100px]:row-auto max-[680px]:text-[9px] short:hidden tv:hidden'}>
        <span>{isFetching ? 'Updating feed…' : 'TechFeed · Live technology briefing'}</span>
        <span>
          {lastUpdated
            ? `Updated ${lastUpdated.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
            : 'Waiting for first update'}
        </span>
      </footer>
      <LiveTicker articles={articles} />
    </main>
  )
}
