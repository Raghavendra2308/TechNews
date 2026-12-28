import { useEffect, useRef } from 'react'
import type { NewsArticle } from '../types'
import { NewsImage } from '../../../shared/components/NewsImage'
import { formatAbsoluteTime, formatRelativeTime } from '../../../shared/utils/time'
import { getCategoryLabel } from '../../../shared/constants/categoryLabels'
import { LatestBadge } from './LatestBadge'

export const FEATURE_ROTATION_INTERVAL_MS = 15_000

export function FeaturedStory({
  article,
  articleIndex,
  totalArticles,
  isTrending = false,
  onPrevious,
  onNext,
  canGoPrevious = true,
  canGoNext = true,
  fullBleed = false,
}: {
  article: NewsArticle
  articleIndex: number
  totalArticles: number
  isTrending?: boolean
  onPrevious: () => void
  onNext: () => void
  canGoPrevious?: boolean
  canGoNext?: boolean
  fullBleed?: boolean
}) {
  const description = article.description
    ?.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() ?? null
  const titleParts = article.title.split(/(\s+)/)
  const titleWordIndexes = titleParts.reduce<number[]>(
    (indexes, part, index) => part.trim() ? [...indexes, index] : indexes,
    [],
  )
  const highlightFrom = titleWordIndexes[Math.max(0, titleWordIndexes.length - 2)] ?? -1

  /* reset progress bar animation on each new article */
  const progRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = progRef.current
    if (!el) return
    el.style.animation = 'none'
    void el.getBoundingClientRect()   // force reflow
    el.style.animation = ''
  }, [article.id])

  return (
    <article
      className={`news-feature-card ${fullBleed ? 'news-feature-card--glow' : ''}`}
      aria-label={`Featured: ${article.title}`}
    >
      {/* Background image — right side, fades left */}
      <NewsImage article={article} eager
        className="news-feature-image"
      />

      {/* Gradient: heavy left → transparent right so text sits on dark */}
      <div className="news-feature-shade"
        aria-hidden="true" />

      {/* Content layer */}
      <div className="news-feature-content">

        {/* ── TOP: category badge (+ trending) ── */}
        <div className="flex flex-wrap items-center gap-2">
          {isTrending && (
            <span className="inline-flex items-center gap-1.5 rounded-full
              border border-accent/40 bg-accent/15 px-3 py-1
              text-[clamp(10px,0.9vh,13px)] font-bold tracking-widest text-accent">
              🔥 TRENDING
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full
            border border-white/20 bg-white/10 px-3 py-1 backdrop-blur-sm
            text-[clamp(10px,0.9vh,13px)] font-semibold text-white">
            {/* chip icon matching the reference */}
            <svg viewBox="0 0 14 14" fill="currentColor" className="h-3 w-3 opacity-80" aria-hidden="true">
              <rect x="3" y="3" width="8" height="8" rx="1" opacity=".5"/>
              <rect x="1" y="4" width="2" height="1" rx=".5"/>
              <rect x="1" y="6" width="2" height="1" rx=".5"/>
              <rect x="1" y="8" width="2" height="1" rx=".5"/>
              <rect x="11" y="4" width="2" height="1" rx=".5"/>
              <rect x="11" y="6" width="2" height="1" rx=".5"/>
              <rect x="11" y="8" width="2" height="1" rx=".5"/>
              <rect x="4" y="1" width="1" height="2" rx=".5"/>
              <rect x="6" y="1" width="1" height="2" rx=".5"/>
              <rect x="8" y="1" width="1" height="2" rx=".5"/>
              <rect x="4" y="11" width="1" height="2" rx=".5"/>
              <rect x="6" y="11" width="1" height="2" rx=".5"/>
              <rect x="8" y="11" width="1" height="2" rx=".5"/>
            </svg>
            {getCategoryLabel(article.category)}
          </span>
          <LatestBadge publishedAt={article.publishedAt} />
        </div>

        {/* ── MIDDLE: headline + description ── */}
        <div className="news-feature-copy">
          <h1 className="news-feature-title">
            {titleParts.map((part, index) => part.trim() && index >= highlightFrom
              ? <span key={index} className="news-title-highlight">{part}</span>
              : <span key={index}>{part}</span>)}
          </h1>

          {description && (
            <div className="flex items-start gap-3 max-w-[52ch]">
              {/* Green left border bar */}
              <span className="mt-1 h-full min-h-[2.5em] w-[3px] shrink-0 rounded-full bg-accent"
                aria-hidden="true" />
              <p className="news-feature-description">
                {description}
              </p>
            </div>
          )}
          <a className="news-read-link" href={article.url} target="_blank" rel="noopener noreferrer">
            Read Full Story
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2}
              className="h-5 w-5" aria-hidden="true">
              <path d="M4 10h11M10 5l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
        </div>

        {/* ── BOTTOM ROW: prev/next · counter · source · time · dots ── */}
        <div className="news-meta-row">

          {/* Nav buttons */}
          <div className="flex items-center gap-2">
            <button type="button" onClick={onPrevious} disabled={!canGoPrevious}
              aria-label="Previous story"
              className="news-nav-button
                place-items-center rounded-lg border border-ink-600 bg-ink-900/70
                text-white transition hover:border-accent/60 hover:text-accent
                disabled:opacity-30 disabled:pointer-events-none">
              <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={2}
                strokeLinecap="round" className="h-3 w-3" aria-hidden="true">
                <path d="M8 1 3 6l5 5"/>
              </svg>
            </button>
            <button type="button" onClick={onNext} disabled={!canGoNext}
              aria-label="Next story"
              className="news-nav-button
                place-items-center rounded-lg border border-ink-600 bg-ink-900/70
                text-white transition hover:border-accent/60 hover:text-accent
                disabled:opacity-30 disabled:pointer-events-none">
              <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={2}
                strokeLinecap="round" className="h-3 w-3" aria-hidden="true">
                <path d="M4 1l5 5-5 5"/>
              </svg>
            </button>
          </div>

          {/* Counter */}
          <span className="text-[clamp(11px,1.1vh,15px)] font-semibold tabular-nums text-ink-300">
            {articleIndex + 1}&thinsp;/&thinsp;{totalArticles}
          </span>

          {/* Divider */}
          <span className="hidden h-4 w-px bg-ink-600 sm:block" aria-hidden="true" />

          {/* Source avatar + name */}
          <div className="flex items-center gap-2">
            <span className="grid h-[clamp(22px,2.4vh,32px)] w-[clamp(22px,2.4vh,32px)]
              place-items-center rounded-full bg-accent/20 font-bold uppercase
              text-[clamp(10px,0.9vh,13px)] text-accent">
              {article.sourceName.slice(0, 1)}
            </span>
            <span className="font-semibold text-white text-[clamp(11px,1.1vh,15px)]">
              {article.sourceName}
            </span>
          </div>

          {/* Divider */}
          <span className="hidden h-4 w-px bg-ink-600 sm:block" aria-hidden="true" />

          {/* Time */}
          <time dateTime={article.publishedAt}
            title={formatAbsoluteTime(article.publishedAt)}
            className="flex items-center gap-1.5 text-[clamp(11px,1.1vh,15px)] text-ink-300">
            <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth={1.4}
              className="h-3.5 w-3.5" aria-hidden="true">
              <circle cx="7" cy="7" r="5.5"/>
              <path d="M7 4.5V7l2 1.5"/>
            </svg>
            {formatRelativeTime(article.publishedAt)}
          </time>

          {/* Dot indicators — ml-auto pushes to right */}
          {totalArticles > 1 && (
            <div className="ml-auto flex items-center gap-[6px]" aria-hidden="true">
              {Array.from({ length: Math.min(totalArticles, 7) }, (_, i) => (
                <span key={i}
                  className={`block rounded-full transition-all duration-300 ${
                    i === (articleIndex % Math.min(totalArticles, 7))
                      ? 'h-2.5 w-2.5 bg-accent shadow-[0_0_6px_rgba(34,197,94,.7)]'
                      : 'h-2 w-2 bg-white/25'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Progress bar */}
      {totalArticles > 1 && (
        <div className="absolute bottom-0 left-0 h-[2px] w-full bg-white/10" aria-hidden="true">
          <div ref={progRef} className="feat-progress h-full bg-accent"
            style={{'--dur': `${FEATURE_ROTATION_INTERVAL_MS}ms`} as React.CSSProperties} />
        </div>
      )}
    </article>
  )
}
