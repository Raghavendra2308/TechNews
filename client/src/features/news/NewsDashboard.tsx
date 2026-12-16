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
  { label: 'Layoffs & Job Cuts', category: 'Layoffs & Workforce Changes' },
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

const ALL_SECTIONS = [...SECTION_TABS, ...MORE_SECTIONS]

const ARTWORK_THEMES = {
  intelligence: 'from-cyan-800 via-slate-800 to-indigo-950',
  security: 'from-rose-900 via-slate-800 to-orange-950',
  business: 'from-amber-800 via-slate-800 to-stone-950',
  software: 'from-emerald-800 via-slate-800 to-teal-950',
  devices: 'from-sky-800 via-slate-800 to-blue-950',
  science: 'from-violet-800 via-slate-800 to-indigo-950',
  technology: 'from-blue-800 via-slate-800 to-slate-950',
} as const

type ArtworkTheme = keyof typeof ARTWORK_THEMES

const getArtworkTheme = (category: string | null): ArtworkTheme => {
  const value = category?.toLowerCase() ?? ''

  if (value.includes('artificial intelligence')) return 'intelligence'
  if (value.includes('cyber') || value.includes('security')) return 'security'
  if (
    value.includes('business') ||
    value.includes('industry') ||
    value.includes('layoff') ||
    value.includes('workforce')
  ) {
    return 'business'
  }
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
  className,
  loading = 'lazy',
}: {
  article: NewsArticle
  className: string
  loading?: 'eager' | 'lazy'
}) {
  const [imageLoaded, setImageLoaded] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)
  const imageUrl = article.image?.trim()

  useEffect(() => {
    setImageLoaded(false)
    setImageFailed(false)
  }, [imageUrl])

  return (
    <div className={`isolate overflow-hidden bg-slate-900 ${className}`} aria-hidden="true">
      <div className={`absolute inset-0 bg-gradient-to-br ${ARTWORK_THEMES[getArtworkTheme(article.category)]}`} />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_76%_40%,rgba(103,232,249,0.28),transparent_34%)]" />
      <div className="absolute right-[12%] top-[12%] aspect-square w-[min(42%,18rem)] rounded-full border border-white/25">
        <span className="absolute inset-[16%] rounded-full border border-white/20" />
        <span className="absolute inset-[34%] rounded-full border border-white/25 bg-white/10 shadow-[0_0_50px_rgba(125,211,252,0.25)]" />
      </div>
      {imageUrl && !imageFailed ? (
        <img
          key={imageUrl}
          src={imageUrl}
          alt=""
          loading={loading}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setImageLoaded(true)}
          onError={() => {
            setImageLoaded(false)
            setImageFailed(true)
          }}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${imageLoaded ? 'opacity-100' : 'opacity-0'}`}
        />
      ) : null}
    </div>
  )
}

function ArticleMeta({
  article,
  inverse = false,
}: {
  article: NewsArticle
  inverse?: boolean
}) {
  return (
    <div className={`flex flex-wrap items-center gap-2 text-[11px] ${inverse ? 'text-white/75' : 'text-slate-500'}`}>
      <span className={`font-semibold ${inverse ? 'text-white' : 'text-slate-700'}`}>{article.source.name}</span>
      <span className={inverse ? 'text-blue-200' : 'text-blue-600'} aria-hidden="true">·</span>
      <time dateTime={article.publishedAt}>{formatPublishedAt(article.publishedAt)}</time>
    </div>
  )
}

function FeaturedStory({ article }: { article: NewsArticle }) {
  return (
    <article className="group min-w-0 overflow-hidden rounded-[1.75rem] bg-slate-950 shadow-xl shadow-slate-900/10" data-article-id={article.id}>
      <a
        className="relative block h-[360px] text-white sm:h-[420px] xl:h-[min(48vh,480px)] 2xl:h-[min(56vh,620px)]"
        href={article.url}
        target="_blank"
        rel="noreferrer"
        aria-label={`Read ${article.title} from ${article.source.name}`}
      >
        <ArticleImage article={article} className="absolute inset-0" loading="eager" />
        <span className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/35 to-slate-950/5 transition-colors group-hover:via-slate-950/45" />
        <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 lg:p-10 2xl:p-12">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <span className="rounded-full border border-white/30 bg-white/15 px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-[0.14em] backdrop-blur-md">
              Top story
            </span>
            <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-white/85">
              {article.category ?? 'Technology'}
            </span>
          </div>
          <h2 className="mb-3 line-clamp-3 max-w-4xl font-serif text-3xl font-medium leading-[1.04] tracking-[-0.045em] text-balance drop-shadow sm:text-4xl lg:text-5xl 2xl:text-6xl">
            {article.title}
          </h2>
          {article.description ? (
            <p className="mb-5 line-clamp-2 max-w-3xl text-sm leading-relaxed text-white/80 2xl:text-base">
              {article.description}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <ArticleMeta article={article} inverse />
            <span className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-white">
              Read story <span aria-hidden="true">↗</span>
            </span>
          </div>
        </div>
      </a>
    </article>
  )
}

function LatestHeadlines({ articles }: { articles: NewsArticle[] }) {
  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-2 flex items-end justify-between border-b border-slate-100 pb-4">
        <div>
          <span className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-blue-700 2xl:text-xs">The newsroom</span>
          <h2 className="mt-1 font-serif text-2xl font-medium tracking-tight text-slate-900 2xl:text-3xl">Latest headlines</h2>
        </div>
        <span className="font-serif text-lg text-blue-700">{String(articles.length).padStart(2, '0')}</span>
      </div>
      <ol className="divide-y divide-slate-100">
        {articles.map((article, index) => (
          <li key={article.id}>
            <a
              className="group grid grid-cols-[1.25rem_3rem_minmax(0,1fr)_0.75rem] items-center gap-2.5 py-3"
              href={article.url}
              target="_blank"
              rel="noreferrer"
            >
              <span className="font-serif text-xs text-slate-400">{String(index + 1).padStart(2, '0')}</span>
              <ArticleImage article={article} className="relative h-11 w-12 rounded-lg" />
              <span className="grid min-w-0 gap-1">
                <span className="truncate text-[9px] font-extrabold uppercase tracking-[0.08em] text-blue-700 2xl:text-[11px]">
                  {article.category ?? 'Technology'}
                </span>
                <span className="line-clamp-2 font-serif text-base leading-snug text-slate-900 group-hover:text-blue-700 2xl:text-lg">
                  {article.title}
                </span>
                <span className="truncate text-[11px] text-slate-500 2xl:text-xs">
                  {article.source.name} <span className="text-blue-600">·</span> {formatPublishedAt(article.publishedAt)}
                </span>
              </span>
              <span className="text-sm text-slate-400 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-blue-700" aria-hidden="true">↗</span>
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
    <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-1 flex items-end justify-between border-b border-slate-100 pb-4">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-blue-700 2xl:text-xs">In this edition</span>
          <h2 className="mt-1 font-serif text-2xl font-medium tracking-tight text-slate-900 2xl:text-3xl">Most-covered topics</h2>
        </div>
        <span className="text-lg text-rose-500" aria-hidden="true">↗</span>
      </div>
      <div className="divide-y divide-slate-100">
        {topics.map(({ category, count, latest }, index) => (
          <button
            className="grid w-full grid-cols-[1.5rem_minmax(0,1fr)_0.75rem] items-start gap-2.5 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            key={category}
            type="button"
            onClick={() => onSelectCategory(category)}
          >
            <span className="font-serif text-xs text-slate-400">{String(index + 1).padStart(2, '0')}</span>
            <span className="grid min-w-0 gap-1">
              <span className="truncate text-[10px] font-extrabold uppercase tracking-[0.08em] text-blue-700 2xl:text-xs">
                {category}
                <span className="ml-2 font-medium normal-case tracking-normal text-slate-400">{count} in feed</span>
              </span>
              <span className="line-clamp-2 font-serif text-sm leading-snug text-slate-800 2xl:text-base">{latest.title}</span>
            </span>
            <span className="text-slate-400 transition group-hover:text-blue-700" aria-hidden="true">↗</span>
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
  const layoutClass = [
    'xl:col-span-7',
    'xl:col-span-5',
    'xl:col-span-4',
    'xl:col-span-4',
    'xl:col-span-4',
    'xl:col-span-12',
  ][position] ?? 'xl:col-span-4'

  return (
    <article
      className={`group min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-2 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg hover:shadow-slate-900/10 ${layoutClass}`}
      data-article-id={article.id}
    >
      <a href={article.url} target="_blank" rel="noreferrer" aria-label={`Read ${article.title}`}>
        <ArticleImage
          article={article}
          className={`relative aspect-[16/10] rounded-xl ${position === 5 ? 'xl:aspect-[4/1]' : ''}`}
        />
        <div className="px-3 pb-3 pt-4">
          <span className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-blue-700 2xl:text-[11px]">
            {article.category ?? 'Technology'}
          </span>
          <h3 className="mt-2 line-clamp-3 font-serif text-xl font-medium leading-snug tracking-tight text-slate-900 group-hover:text-blue-700 sm:text-2xl 2xl:text-3xl">
            {article.title}
          </h3>
          {article.description ? (
            <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600 2xl:text-base">
              {article.description}
            </p>
          ) : null}
          <div className="mt-3">
            <ArticleMeta article={article} />
          </div>
        </div>
      </a>
    </article>
  )
}

function BreakingTicker({ articles }: { articles: NewsArticle[] }) {
  if (articles.length === 0) return null

  return (
    <aside className="mt-10 flex min-w-0 items-center overflow-hidden rounded-2xl bg-slate-900 text-white" aria-label="Latest technology headlines">
      <div className="flex shrink-0 items-center gap-2.5 self-stretch border-r border-white/15 px-4 text-[9px] font-extrabold uppercase tracking-[0.14em] text-rose-200 sm:px-5">
        <span className="h-2 w-2 rounded-full bg-rose-400" />
        Latest
      </div>
      <div className="flex min-w-0 gap-6 overflow-x-auto px-4 py-3 [scrollbar-width:thin] sm:px-5">
        {articles.slice(0, 12).map((article) => (
          <a
            className="flex shrink-0 items-center gap-2 text-xs text-white/85 hover:text-white 2xl:text-sm"
            key={article.id}
            href={article.url}
            target="_blank"
            rel="noreferrer"
          >
            <span className="text-[9px] font-extrabold uppercase tracking-wider text-blue-200">{article.source.name}</span>
            <span className="max-w-64 truncate">{article.title}</span>
            <span className="text-blue-300" aria-hidden="true">◆</span>
          </a>
        ))}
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
    isRotationPaused,
    refetch,
    toggleRotation,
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
    .filter(({ id }) => id !== featuredArticle?.id)
    .slice(0, 4)
  const coverageArticles = getFollowingArticles(
    5,
    6,
    latestArticles.map(({ id }) => id),
  )

  const selectSection = (label: string, value?: string) => {
    setSectionLabel(label)
    setCategory(value)
  }

  const isCustomCategory =
    Boolean(category) &&
    !ALL_SECTIONS.some(({ category: value }) => value === category)

  return (
    <main className="mx-auto min-h-screen w-full max-w-[1480px] px-4 pb-12 sm:px-6 lg:px-10 2xl:max-w-[1760px] 2xl:px-12">
      <header className="sticky top-0 z-30 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 border-b border-slate-200/80 bg-slate-50/90 py-3 backdrop-blur-xl md:grid-cols-[minmax(190px,1fr)_minmax(220px,440px)_minmax(190px,1fr)] md:gap-6 md:py-4 2xl:grid-cols-[minmax(240px,1fr)_minmax(320px,560px)_minmax(240px,1fr)] 2xl:gap-8 2xl:py-5">
        <a className="inline-flex min-w-0 w-fit items-center gap-2 sm:gap-3" href="/" aria-label="TechFeed by Star Knowledge front page">
          <img
            className="h-6 w-auto max-w-[88px] shrink-0 object-contain sm:h-8 sm:max-w-[138px] 2xl:h-10 2xl:max-w-[180px]"
            src="/star-knowledge-logo.png"
            alt="Star Knowledge"
          />
          <span className="grid min-w-0 gap-0.5 border-l border-slate-200 pl-2 sm:pl-3">
            <span className="truncate text-[10px] font-black tracking-[0.1em] text-slate-900 sm:text-sm 2xl:text-base">TECHFEED</span>
            <span className="hidden text-[8px] font-bold tracking-[0.13em] text-slate-500 sm:block 2xl:text-[10px]">GLOBAL TECHNOLOGY JOURNAL</span>
          </span>
        </a>

        <label className="col-span-2 row-start-2 flex h-11 min-w-0 items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 text-slate-500 shadow-sm transition focus-within:border-blue-400 focus-within:ring-4 focus-within:ring-blue-100 md:col-span-1 md:col-start-2 md:row-start-1 2xl:h-12 2xl:px-4">
          <span className="text-lg text-blue-700" aria-hidden="true">⌕</span>
          <input
            className="min-w-0 flex-1 border-0 bg-transparent text-xs text-slate-900 outline-none placeholder:text-slate-400 2xl:text-sm"
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.currentTarget.value)}
            placeholder="Search the technology desk"
            aria-label="Search news"
          />
          {searchInput ? (
            <button
              className="text-lg text-slate-400 hover:text-slate-700"
              type="button"
              onClick={() => setSearchInput('')}
              aria-label="Clear search"
            >
              ×
            </button>
          ) : null}
        </label>

        <div className="flex items-center justify-end gap-2 sm:gap-4">
          <span className="hidden border-r border-slate-200 pr-4 text-right text-[10px] text-slate-500 sm:grid">
            <span>{clock.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
            <strong className="text-sm tabular-nums text-slate-900">
              {clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </strong>
          </span>
          <span className="grid grid-cols-[8px_auto] items-center gap-x-2" aria-live="polite">
            <span className={`h-2 w-2 rounded-full ${isFetching ? 'bg-amber-500 animate-pulse' : isError ? 'bg-rose-500' : 'bg-emerald-500'}`} />
            <span className="grid gap-0.5">
              <strong className="text-[10px] font-extrabold tracking-[0.08em] text-slate-800 2xl:text-xs">
                {isFetching ? 'UPDATING' : isError ? 'FEED ISSUE' : 'NEWS FEED'}
              </strong>
              <small className="text-[9px] text-slate-500 2xl:text-[11px]">
                {lastUpdated
                  ? `Checked ${lastUpdated.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
                  : 'Waiting for first update'}
              </small>
            </span>
          </span>
          <button
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-blue-300 hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-wait disabled:opacity-60 2xl:min-h-12 2xl:px-4 2xl:text-sm"
            type="button"
            onClick={() => { void refetch() }}
            disabled={isFetching}
            aria-label="Refresh news feed"
          >
            <span className={isFetching ? 'animate-spin' : ''} aria-hidden="true">↻</span>
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </header>

      <section className="flex min-h-12 items-center justify-between gap-4 2xl:min-h-14" aria-label="News source filter">
        <span className="hidden font-serif text-xs italic text-slate-500 sm:inline">Browse the signal</span>
        <label className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.1em] text-slate-500">
          <span>Source</span>
          <select
            className="max-w-52 rounded-lg border border-slate-200 bg-white py-2 pl-3 pr-7 text-xs normal-case tracking-normal text-slate-800 shadow-sm 2xl:text-sm"
            value={source}
            onChange={(event) => setSource(event.currentTarget.value)}
            aria-label="Filter by news source"
          >
            <option value="">All publishers</option>
            {knownSources.map((sourceName) => (
              <option key={sourceName} value={sourceName}>{sourceName}</option>
            ))}
          </select>
        </label>
      </section>

      <nav className="sticky top-[104px] z-20 -mx-4 flex min-h-14 items-center gap-4 overflow-x-auto border-y border-slate-200 bg-white/95 px-4 shadow-sm shadow-slate-900/[0.03] backdrop-blur-xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10 md:top-[88px] 2xl:top-[104px] 2xl:min-h-16" aria-label="Technology sections">
        <div className="flex min-w-max items-center gap-1.5 2xl:gap-2">
          {ALL_SECTIONS.map((section) => (
            <button
              className={`rounded-lg px-3.5 py-2.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 sm:px-4 2xl:px-5 2xl:py-3 2xl:text-sm ${sectionLabel === section.label ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'}`}
              key={section.label}
              type="button"
              aria-pressed={sectionLabel === section.label}
              onClick={() => selectSection(section.label, section.category)}
            >
              {section.label}
            </button>
          ))}
          {isCustomCategory && category ? (
            <button
              className={`rounded-lg px-3.5 py-2.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 sm:px-4 2xl:px-5 2xl:py-3 2xl:text-sm ${sectionLabel === category ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'}`}
              type="button"
              aria-pressed={sectionLabel === category}
              onClick={() => selectSection(category, category)}
            >
              {category}
            </button>
          ) : null}
        </div>
      </nav>

      <section className="flex items-end justify-between gap-4 py-6 sm:py-7 2xl:py-10">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-blue-700 2xl:text-xs">
            The global technology briefing
          </span>
          <h1 className="mt-1.5 font-serif text-4xl font-medium leading-none tracking-[-0.055em] text-slate-950 sm:text-5xl lg:text-[3.25rem] 2xl:text-[4.5rem]">
            Technology, in focus.
          </h1>
        </div>
        <div className="grid shrink-0 justify-items-end gap-0.5 pb-1 text-[10px] text-slate-500 sm:flex sm:items-baseline sm:gap-2 2xl:text-xs">
          <strong className="font-serif text-xl font-medium text-slate-900 sm:text-2xl 2xl:text-3xl">
            {articles.length.toLocaleString()}
          </strong>
          <span>stories in this edition</span>
        </div>
      </section>

      {category || source || search ? (
        <div className="-mt-3 mb-5 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500">Filtered by</span>
          {category ? (
            <span className="rounded-full bg-blue-50 px-3 py-1 font-medium text-blue-800">{sectionLabel}</span>
          ) : null}
          {source ? (
            <span className="rounded-full bg-slate-200 px-3 py-1 font-medium text-slate-700">{source}</span>
          ) : null}
          {search ? (
            <span className="rounded-full bg-slate-200 px-3 py-1 font-medium text-slate-700">“{search}”</span>
          ) : null}
          <button
            className="ml-auto rounded px-2 py-1 font-semibold text-blue-700 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            type="button"
            onClick={() => {
              selectSection('All News')
              setSource('')
              setSearchInput('')
              setSearch('')
            }}
          >
            Clear filters
          </button>
        </div>
      ) : null}

      {isError ? (
        <div className="mb-5 grid gap-1 rounded-xl border border-rose-200 border-l-4 border-l-rose-500 bg-rose-50 px-4 py-3 text-xs text-rose-900" role="alert">
          <strong>We couldn’t refresh the feed.</strong>
          <span className="text-rose-700">
            {error instanceof Error ? error.message : 'Check the API connection and try again.'}
          </span>
          <button
            className="mt-1 w-fit rounded-md bg-rose-100 px-3 py-1.5 font-semibold text-rose-900 hover:bg-rose-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
            type="button"
            onClick={() => { void refetch() }}
          >
            Try again
          </button>
        </div>
      ) : null}

      {isPending ? (
        <section className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(320px,0.82fr)]" aria-label="Loading news" aria-busy="true">
          <span className="sr-only">Loading the latest news</span>
          <div className="h-[360px] animate-pulse rounded-3xl bg-slate-200 sm:h-[420px]" />
          <div className="grid content-start gap-4">
            <div className="h-64 animate-pulse rounded-3xl bg-slate-200" />
            <div className="h-48 animate-pulse rounded-3xl bg-slate-200" />
          </div>
        </section>
      ) : null}

      {!isPending && !isError && articles.length === 0 ? (
        <section className="grid min-h-[34vh] place-content-center justify-items-center text-center">
          <h2 className="font-serif text-2xl text-slate-900">No stories match this edition.</h2>
          <p className="mt-2 text-sm text-slate-500">Try a different section, publisher or search term.</p>
        </section>
      ) : null}

      {featuredArticle ? (
        <>
          <section className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(320px,0.82fr)]" aria-label="Featured news and headlines">
            <FeaturedStory key={featuredArticle.id} article={featuredArticle} />
            <aside className="grid min-w-0 gap-4">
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
            <section className="mt-10 sm:mt-14" aria-label="More technology coverage">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <span className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-blue-700">
                    Across the ecosystem
                  </span>
                  <h2 className="mt-1 font-serif text-3xl font-medium tracking-tight text-slate-950">
                    More from the feed
                  </h2>
                </div>
                <button
                  className="rounded-lg px-2.5 py-2 text-[10px] font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 sm:text-xs"
                  type="button"
                  onClick={toggleRotation}
                  aria-pressed={isRotationPaused}
                >
                  {isRotationPaused ? 'Resume featured story' : 'Pause featured story'}
                </button>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-12">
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
