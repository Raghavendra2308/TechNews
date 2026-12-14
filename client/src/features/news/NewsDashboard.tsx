import { useEffect, useMemo, useState } from 'react'
import { useNewsDashboard } from './useNewsDashboard'
import type { NewsFilters } from './newsApi'
import type { NewsArticle } from './news.types'

const SECTION_TABS = [
  { label: 'All News' },
  { label: 'Artificial Intelligence', category: 'Artificial Intelligence' },
  { label: 'Tech Business', category: 'Tech Business & Industry' },
  { label: 'Software', category: 'Software & Platforms' },
  { label: 'Cybersecurity', category: 'Gadgets & Cybersecurity' },
]

const MORE_SECTIONS = [
  { label: 'Layoffs & Hiring', category: 'Tech Business & Industry' },
  { label: 'Programming Languages', category: 'Software & Platforms' },
  {
    label: 'Gadgets & Consumer Electronics',
    category: 'Gadgets &Consumer Electronics',
  },
  {
    label: 'Science & Innovation',
    category: 'Emerging Technology & Research',
  },
]

const getArtworkTheme = (category: string | null): string => {
  const value = category?.toLowerCase() ?? ''

  if (value.includes('artificial intelligence')) return 'intelligence'
  if (value.includes('cyber') || value.includes('security')) return 'security'
  if (value.includes('business') || value.includes('industry')) return 'business'
  if (
    value.includes('software') ||
    value.includes('programming') ||
    value.includes('platform') ||
    value.includes('blockchain') ||
    value.includes('database') ||
    value.includes('developer')
  ) {
    return 'software'
  }
  if (
    value.includes('gadget') ||
    value.includes('consumer') ||
    value.includes('electronics') ||
    value.includes('telecommunications') ||
    value.includes('networks')
  ) {
    return 'devices'
  }
  if (
    value.includes('science') ||
    value.includes('research') ||
    value.includes('biotechnology') ||
    value.includes('health') ||
    value.includes('space') ||
    value.includes('robotics') ||
    value.includes('chip') ||
    value.includes('cloud')
  ) {
    return 'science'
  }
  return 'technology'
}

const formatPublishedAt = (value: string): string => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Time unavailable'

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

function ArticleImage({
  article,
  featured = false,
  compact = false,
}: {
  article: NewsArticle
  featured?: boolean
  compact?: boolean
}) {
  const [imageLoaded, setImageLoaded] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)
  const theme = getArtworkTheme(article.category)
  const imageUrl = article.image?.trim()
  const imageIsFallback = !imageUrl || imageFailed

  useEffect(() => {
    setImageLoaded(false)
    setImageFailed(false)
  }, [imageUrl])

  return (
    <figure
      className={`article-image article-image-${theme}${featured ? ' article-image-featured' : ''}${compact ? ' article-image-compact headline-thumb' : ''}${imageIsFallback ? ' article-image-fallback' : ''}${imageLoaded ? ' article-image-loaded' : ''}`}
      aria-hidden="true"
    >
      <div className="image-artwork">
        <span className="artwork-grid" />
        <span className="artwork-orbit artwork-orbit-one" />
        <span className="artwork-orbit artwork-orbit-two" />
        <span className="artwork-core" />
        <span className="artwork-category">{article.category ?? 'Technology'}</span>
      </div>
      {imageUrl && !imageFailed ? (
        <img
          key={imageUrl}
          src={imageUrl}
          alt=""
          loading={featured ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setImageLoaded(true)}
          onError={() => {
            setImageLoaded(false)
            setImageFailed(true)
          }}
        />
      ) : null}
      {featured ? <span className="image-shade" /> : null}
    </figure>
  )
}

function ArticleMeta({ article }: { article: NewsArticle }) {
  return (
    <div className="article-meta">
      <span className="meta-source">{article.source.name}</span>
      <span className="meta-separator" aria-hidden="true">·</span>
      <time dateTime={article.publishedAt}>{formatPublishedAt(article.publishedAt)}</time>
    </div>
  )
}

function FeaturedStory({ article }: { article: NewsArticle }) {
  return (
    <article className="featured-story" data-article-id={article.id}>
      <a
        className="featured-story-link"
        href={article.url}
        target="_blank"
        rel="noreferrer"
        aria-label={`Read ${article.title} from ${article.source.name}`}
      >
        <ArticleImage article={article} featured />
        <div className="featured-content">
          <div className="featured-kicker">
            <span className="editorial-label">Top story</span>
            <span className="featured-category">{article.category ?? 'Technology'}</span>
          </div>
          <h2>{article.title}</h2>
          {article.description ? (
            <p className="featured-summary">{article.description}</p>
          ) : null}
          <div className="featured-footer">
            <ArticleMeta article={article} />
            <span className="read-story">Read story <span aria-hidden="true">↗</span></span>
          </div>
        </div>
      </a>
    </article>
  )
}

function LatestHeadlines({ articles }: { articles: NewsArticle[] }) {
  return (
    <section className="sidebar-section latest-headlines">
      <div className="sidebar-heading">
        <div>
          <span className="section-overline">THE NEWSROOM</span>
          <h2>Latest headlines</h2>
        </div>
        <span className="sidebar-count">{String(articles.length).padStart(2, '0')}</span>
      </div>
      <ol className="headline-list">
        {articles.map((article, index) => (
          <li key={article.id}>
            <a href={article.url} target="_blank" rel="noreferrer">
              <span className="headline-index">{String(index + 1).padStart(2, '0')}</span>
              <ArticleImage article={article} compact />
              <span className="headline-body">
                <span className="headline-category">{article.category ?? 'Technology'}</span>
                <span className="headline-title">{article.title}</span>
                <span className="headline-meta">
                  {article.source.name} <span aria-hidden="true">·</span> {formatPublishedAt(article.publishedAt)}
                </span>
              </span>
              <span className="headline-arrow" aria-hidden="true">↗</span>
            </a>
          </li>
        ))}
      </ol>
    </section>
  )
}

function TrendingTopics({
  articles,
  onSelectCategory,
}: {
  articles: NewsArticle[]
  onSelectCategory: (category: string) => void
}) {
  const topics = useMemo(() => {
    const categories = new Map<string, { count: number; latest: NewsArticle }>()

    for (const article of articles) {
      const category = article.category
      if (!category || category === 'General') continue

      const current = categories.get(category)
      categories.set(category, {
        count: (current?.count ?? 0) + 1,
        latest: current?.latest ?? article,
      })
    }

    return [...categories.entries()]
      .sort((left, right) => right[1].count - left[1].count)
      .slice(0, 2)
      .map(([category, details]) => ({ category, ...details }))
  }, [articles])

  if (topics.length === 0) return null

  return (
    <section className="sidebar-section trending-section">
      <div className="sidebar-heading">
        <div>
          <span className="section-overline">COVERAGE TRENDS</span>
          <h2>Trending topics</h2>
        </div>
        <span className="trend-signal" aria-hidden="true">↗</span>
      </div>
      <div className="trending-list">
        {topics.map(({ category, count, latest }, index) => (
          <button
            className="trending-topic"
            key={category}
            type="button"
            onClick={() => onSelectCategory(category)}
          >
            <span className="trend-rank">{String(index + 1).padStart(2, '0')}</span>
            <span className="trend-copy">
              <span className="trend-category">
                {category}<span className="trend-count">{count} in feed</span>
              </span>
              <span className="trend-story">{latest.title}</span>
            </span>
            <span className="trend-arrow" aria-hidden="true">↗</span>
          </button>
        ))}
      </div>
    </section>
  )
}

function CoverageCard({
  article,
  position,
}: {
  article: NewsArticle
  position: number
}) {
  return (
    <article className={`coverage-card coverage-card-${position + 1}`} data-article-id={article.id}>
      <a href={article.url} target="_blank" rel="noreferrer" aria-label={`Read ${article.title}`}>
        <ArticleImage article={article} />
        <div className="coverage-copy">
          <span className="coverage-category">{article.category ?? 'Technology'}</span>
          <h3>{article.title}</h3>
          <ArticleMeta article={article} />
        </div>
      </a>
    </article>
  )
}

function BreakingTicker({ articles }: { articles: NewsArticle[] }) {
  if (articles.length === 0) return null
  const tickerStories = articles.slice(0, 12)

  return (
    <aside className="breaking-ticker" aria-label="Breaking technology headlines">
      <div className="ticker-heading">
        <span className="ticker-pulse" />
        <span>Live</span>
      </div>
      <div className="ticker-viewport">
        <div className="ticker-marquee">
          {[...tickerStories, ...tickerStories].map((article, index) => (
            <span className="ticker-story" key={`${article.id}-${index}`} aria-hidden={index >= tickerStories.length}>
              <b>{article.source.name}</b>
              <span>{article.title}</span>
              <i aria-hidden="true">◆</i>
            </span>
          ))}
        </div>
      </div>
    </aside>
  )
}

export function NewsDashboard() {
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<string>()
  const [sectionLabel, setSectionLabel] = useState('All News')
  const [source, setSource] = useState('')
  const [knownSources, setKnownSources] = useState<string[]>([])
  const [clock, setClock] = useState(() => new Date())
  const filters = useMemo<NewsFilters>(
    () => ({
      ...(category ? { category } : {}),
      ...(source ? { source } : {}),
      ...(search ? { search } : {}),
    }),
    [category, search, source],
  )
  const {
    articles,
    activeIndex,
    isPending,
    isError,
    error,
    isFetching,
    lastUpdated,
  } = useNewsDashboard(filters)

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 350)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const names = articles.map(({ source: articleSource }) => articleSource.name)
    setKnownSources((current) => [
      ...new Set([...current, ...names].sort((left, right) => left.localeCompare(right))),
    ])
  }, [articles])

  const featuredArticle = articles[activeIndex]
  const getFollowingArticles = (
    offset: number,
    count: number,
    excludedIds: number[] = [],
  ): NewsArticle[] => {
    if (articles.length < 2) return []

    const stories: NewsArticle[] = []
    const seen = new Set<number>([
      ...excludedIds,
      ...(featuredArticle ? [featuredArticle.id] : []),
    ])
    for (
      let step = offset;
      step < offset + articles.length && stories.length < count && stories.length < articles.length - 1;
      step += 1
    ) {
      const article = articles[(activeIndex + step) % articles.length]
      if (!seen.has(article.id)) {
        seen.add(article.id)
        stories.push(article)
      }
    }
    return stories
  }

  const latestArticles = articles
    .slice(0, 4)
    .filter(({ id }) => id !== featuredArticle?.id)
    .slice(0, 2)
  const coverageArticles = getFollowingArticles(
    5,
    6,
    latestArticles.map(({ id }) => id),
  )

  const selectSection = (label: string, value?: string) => {
    setSectionLabel(label)
    setCategory(value)
  }

  const handleMoreSectionsChange = (value: string) => {
    if (value.startsWith('category:')) {
      const selectedCategory = value.slice('category:'.length)
      selectSection(selectedCategory, selectedCategory)
      return
    }

    const section = MORE_SECTIONS.find(({ label }) => label === value)
    if (section) selectSection(section.label, section.category)
  }
  const selectedMoreSection = MORE_SECTIONS.find(({ label }) => label === sectionLabel)
  const isCustomCategory =
    Boolean(category) &&
    !SECTION_TABS.some(({ category: value }) => value === category) &&
    !MORE_SECTIONS.some(({ category: value }) => value === category)
  const moreSectionsValue = selectedMoreSection?.label ??
    (isCustomCategory && category ? `category:${category}` : '')

  return (
    <main className="publication-shell">
      <header className="publication-header">
        <a className="publication-brand" href="/" aria-label="TechFeed front page">
          <span className="brand-emblem" aria-hidden="true">TF</span>
          <span className="brand-name-wrap">
            <span className="brand-name">TECHFEED</span>
            <span className="brand-descriptor">GLOBAL TECHNOLOGY JOURNAL</span>
          </span>
        </a>

        <label className="publication-search">
          <span className="search-glyph" aria-hidden="true">⌕</span>
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.currentTarget.value)}
            placeholder="Search the technology desk"
            aria-label="Search news"
          />
          {searchInput ? (
            <button type="button" onClick={() => setSearchInput('')} aria-label="Clear search">×</button>
          ) : null}
        </label>

        <div className="publication-status">
          <span className="edition-clock">
            <span>{clock.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
            <strong>{clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>
          </span>
          <span className="live-status" aria-live="polite">
            <span className={`live-indicator${isFetching ? ' live-indicator-syncing' : ''}`} />
            <span>
              <strong>{isFetching ? 'SYNCING' : 'LIVE EDITION'}</strong>
              <small>
                {lastUpdated
                  ? `UPDATED ${lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                  : 'REFRESHES EVERY 60 SEC'}
              </small>
            </span>
          </span>
        </div>
      </header>

      <section className="filter-toolbar" aria-label="News source filter">
        <span className="filter-intro">Browse the signal</span>
        <label className="source-filter">
          <span>Source</span>
          <select value={source} onChange={(event) => setSource(event.currentTarget.value)}>
            <option value="">All publishers</option>
            {knownSources.map((sourceName) => (
              <option key={sourceName} value={sourceName}>{sourceName}</option>
            ))}
          </select>
        </label>
      </section>

      <nav className="publication-nav" aria-label="Technology sections">
        <div className="section-tabs">
          {SECTION_TABS.map((section) => (
            <button
              className={`section-tab${sectionLabel === section.label ? ' section-tab-active' : ''}`}
              key={section.label}
              type="button"
              aria-pressed={sectionLabel === section.label}
              onClick={() => selectSection(section.label, section.category)}
            >
              {section.label}
            </button>
          ))}
          <label className={`more-sections${MORE_SECTIONS.some(({ label }) => label === sectionLabel) ? ' more-sections-active' : ''}`}>
            <span className="sr-only">More news sections</span>
            <select
              value={moreSectionsValue}
              onChange={(event) => handleMoreSectionsChange(event.currentTarget.value)}
              aria-label="More news sections"
            >
              <option value="">More sections</option>
              {isCustomCategory && category ? (
                <option value={`category:${category}`}>{category}</option>
              ) : null}
              {MORE_SECTIONS.map((section) => (
                <option key={section.label} value={section.label}>{section.label}</option>
              ))}
            </select>
            <span aria-hidden="true">⌄</span>
          </label>
        </div>
        <span className="nav-issue">VOL. 01 <i>·</i> THE DAILY BRIEF</span>
      </nav>

      <section className="frontpage-heading">
        <div>
          <span className="frontpage-kicker">THE GLOBAL TECHNOLOGY BRIEFING</span>
          <h1>Technology, in focus.</h1>
        </div>
        <div className="frontpage-count">
          <strong>{articles.length.toLocaleString()}</strong>
          <span>stories in this edition</span>
        </div>
      </section>

      {isError ? (
        <div className="feed-notice" role="alert">
          <strong>We couldn’t refresh the feed.</strong>
          <span>{error instanceof Error ? error.message : 'Check the API connection and try again.'}</span>
        </div>
      ) : null}

      {isPending ? (
        <section className="feed-state" aria-live="polite">
          <span className="loading-mark" />
          <p>Connecting to the technology desk…</p>
        </section>
      ) : null}

      {!isPending && !isError && articles.length === 0 ? (
        <section className="feed-state">
          <h2>No stories match this edition.</h2>
          <p>Try a different section, publisher or search term.</p>
        </section>
      ) : null}

      {featuredArticle ? (
        <>
          <section className="frontpage-layout" aria-label="Featured news and headlines">
            <FeaturedStory key={featuredArticle.id} article={featuredArticle} />

            <aside className="frontpage-sidebar">
              <LatestHeadlines articles={latestArticles} />
              <TrendingTopics
                articles={articles}
                onSelectCategory={(selectedCategory) => {
                  const section = SECTION_TABS.find(({ category: value }) => value === selectedCategory)
                  const moreSection = MORE_SECTIONS.find(({ category: value }) => value === selectedCategory)
                  selectSection(section?.label ?? moreSection?.label ?? selectedCategory, selectedCategory)
                }}
              />
            </aside>
          </section>

          {coverageArticles.length > 0 ? (
            <section className="coverage-section" aria-label="More technology coverage">
              <div className="coverage-heading">
                <div>
                  <span className="frontpage-kicker">ACROSS THE ECOSYSTEM</span>
                  <h2>More from the feed</h2>
                </div>
                <span className="coverage-note">Stories rotate automatically</span>
              </div>
              <div className="editorial-grid">
                {coverageArticles.map((article, index) => (
                  <CoverageCard key={article.id} article={article} position={index} />
                ))}
              </div>
            </section>
          ) : null}
        </>
      ) : null}

      <BreakingTicker articles={articles} />
    </main>
  )
}
