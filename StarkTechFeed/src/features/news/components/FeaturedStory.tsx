import { useEffect, useRef } from 'react'
import type { NewsArticle } from '../types'
import { NewsImage } from '../../../shared/components/NewsImage'
import { formatAbsoluteTime, formatRelativeTime } from '../../../shared/utils/time'
import { toPlainText } from '../../../shared/utils/text'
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
  onDescriptionScrollChange,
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
  onDescriptionScrollChange?: (scrollable: boolean) => void
  canGoPrevious?: boolean
  canGoNext?: boolean
  fullBleed?: boolean
}) {
  const description = article.description ? toPlainText(article.description) : null
  const descriptionRef = useRef<HTMLParagraphElement>(null)
  const onNextRef = useRef(onNext)
  onNextRef.current = onNext
  const title = toPlainText(article.title)
  const titleParts = title.split(/(\s+)/)
  const titleWordIndexes = titleParts.reduce<number[]>(
    (indexes, part, index) => part.trim() ? [...indexes, index] : indexes,
    [],
  )
  const highlightFrom = titleWordIndexes[Math.max(0, titleWordIndexes.length - 2)] ?? -1

  useEffect(() => {
    const descriptionElement = descriptionRef.current
    if (!descriptionElement) {
      onDescriptionScrollChange?.(false)
      return
    }

    const wideLayout = window.matchMedia('(min-width: 1101px)')
    const displayedAt = performance.now()
    let animationFrame = 0
    let startedAt = 0
    let pauseUntil = 0
    let reachedEndAt = 0

    const advanceAfterScroll = () => {
      onDescriptionScrollChange?.(false)
      onNextRef.current()
    }

    const style = getComputedStyle(descriptionElement)
    const fontSize = Number.parseFloat(style.fontSize)
    const lineHeight = Number.parseFloat(style.lineHeight)
    const pixelsPerSecond =
      (Number.isFinite(lineHeight) ? lineHeight : fontSize * 1.45) / 5

    const animate = (time: number) => {
      if (time < pauseUntil) {
        animationFrame = requestAnimationFrame(animate)
        return
      }

      const maxScroll = descriptionElement.scrollHeight - descriptionElement.clientHeight
      if (maxScroll <= 1) return

      if (reachedEndAt) {
        if (
          time - reachedEndAt >= 2_500 &&
          time - displayedAt >= FEATURE_ROTATION_INTERVAL_MS
        ) {
          advanceAfterScroll()
          return
        }
      } else {
        if (!startedAt) startedAt = time
        descriptionElement.scrollTop = Math.min(
          ((time - startedAt) / 1_000) * pixelsPerSecond,
          maxScroll,
        )
        if (descriptionElement.scrollTop >= maxScroll - 1) reachedEndAt = time
      }

      animationFrame = requestAnimationFrame(animate)
    }

    const startScrolling = () => {
      cancelAnimationFrame(animationFrame)
      descriptionElement.scrollTop = 0
      startedAt = 0
      reachedEndAt = 0
      const isScrollable = wideLayout.matches &&
        descriptionElement.scrollHeight > descriptionElement.clientHeight + 1
      onDescriptionScrollChange?.(isScrollable)
      if (isScrollable) {
        pauseUntil = performance.now() + 5_000
        animationFrame = requestAnimationFrame(animate)
      }
    }

    const resizeObserver = new ResizeObserver(startScrolling)
    resizeObserver.observe(descriptionElement)
    startScrolling()
    window.addEventListener('resize', startScrolling)
    wideLayout.addEventListener('change', startScrolling)

    return () => {
      cancelAnimationFrame(animationFrame)
      resizeObserver.disconnect()
      window.removeEventListener('resize', startScrolling)
      wideLayout.removeEventListener('change', startScrolling)
      onDescriptionScrollChange?.(false)
    }
  }, [article.id, description, onDescriptionScrollChange])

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
      aria-label={`Featured: ${title}`}
    >
      {/* Background image â€” right side, fades left */}
      <NewsImage article={article} eager
        className="news-feature-image"
      />

      {/* Gradient: heavy left â†’ transparent right so text sits on dark */}
      <div className="news-feature-shade"
        aria-hidden="true" />

      {/* Content layer */}
      <div className="news-feature-content">

        {/* â”€â”€ TOP: category badge (+ trending) â”€â”€ */}
        <div className="flex flex-wrap items-center gap-2">
          {isTrending && (
            <span className="inline-flex items-center gap-1.5 rounded-full
              border border-accent/40 bg-accent/15 px-3 py-1
              text-[clamp(10px,0.9vh,13px)] font-bold tracking-widest text-accent">
              ðŸ”¥ TRENDING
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

        {/* â”€â”€ MIDDLE: headline + description â”€â”€ */}
        <div className="news-feature-copy">
          <h1 className="news-feature-title">
            {titleParts.map((part, index) => part.trim() && index >= highlightFrom
              ? <span key={index} className="news-title-highlight">{part}</span>
              : <span key={index}>{part}</span>)}
          </h1>

          {description && (
            <div
              className="news-feature-description-row flex shrink-0 items-start gap-3 max-w-[52ch]"
              aria-label="Article description"
            >
              <span className="mt-1 h-full min-h-[2.5em] w-[3px] shrink-0 rounded-full bg-accent"
                aria-hidden="true" />
              <p
                ref={descriptionRef}
                tabIndex={0}
                className="news-feature-description"
              >
                {description}
              </p>
            </div>
          )}
          <div className="news-feature-actions">
            <a className="news-read-link" href={article.url}>
              Read Full Story
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2}
                className="h-5 w-5" aria-hidden="true">
                <path d="M4 10h11M10 5l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </a>
          </div>
        </div>

        {/* â”€â”€ BOTTOM ROW: prev/next Â· counter Â· source Â· time Â· dots â”€â”€ */}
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
            <time dateTime={article.publishedAt}
              title={formatAbsoluteTime(article.publishedAt)}
              className="news-published-time">
              <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth={1.4}
                className="h-3.5 w-3.5" aria-hidden="true">
                <circle cx="7" cy="7" r="5.5"/>
                <path d="M7 4.5V7l2 1.5"/>
              </svg>
              Published Â· {formatRelativeTime(article.publishedAt)}
            </time>
          </div>

          {/* Divider */}
          <span className="hidden h-4 w-px bg-ink-600 sm:block" aria-hidden="true" />

        </div>
      </div>

      <div className="star-knowledge-floating-brand" aria-hidden="true">
        <img src="/star-knowledge-logo-official.webp" alt="" />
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

