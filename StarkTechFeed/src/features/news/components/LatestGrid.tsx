import type { NewsArticle } from '../types'
import { NewsImage } from '../../../shared/components/NewsImage'
import { getCategoryLabel } from '../../../shared/constants/categoryLabels'
import { formatRelativeTime } from '../../../shared/utils/time'
import { LatestBadge } from './LatestBadge'

export function LatestGrid({ articles }: { articles: NewsArticle[] }) {
  if (articles.length === 0) return null

  return (
    <section aria-label="Latest news"
      className="flex flex-col gap-[clamp(6px,0.8vh,12px)]">
      <h2 className="font-display text-[clamp(12px,1.1vh,15px)]
        font-semibold tracking-wide text-ink-400 uppercase">
        Latest News
      </h2>
      <div className="grid gap-[clamp(8px,0.9vw,14px)]
        grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
        {articles.map(article => (
          <a key={article.id}
            href={article.url} target="_blank" rel="noopener noreferrer"
            className="group relative overflow-hidden rounded-xl bg-ink-850
              ring-1 ring-ink-700 transition hover:ring-accent/40
              focus-visible:ring-2 focus-visible:ring-accent">
            {/* image */}
            <div className="relative aspect-video w-full overflow-hidden">
              <NewsImage article={article}
                className="absolute inset-0 h-full w-full object-cover
                  transition duration-300 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t
                from-ink-900/80 via-ink-900/20 to-transparent" />
              <div className="absolute left-2 top-2 flex flex-wrap items-center gap-1">
                <span className="rounded-full bg-ink-950/70 px-2 py-0.5
                  text-[clamp(9px,0.75vw,11px)] font-semibold text-accent
                  ring-1 ring-accent/25 backdrop-blur-sm">
                  {getCategoryLabel(article.category)}
                </span>
                <LatestBadge publishedAt={article.publishedAt} />
              </div>
            </div>
            {/* text */}
            <div className="p-[clamp(8px,0.9vw,14px)]">
              <h3 className="line-clamp-2 font-display font-semibold leading-snug
                text-white text-[clamp(11px,1vw,15px)]
                group-hover:text-accent transition-colors">
                {article.title}
              </h3>
              <p className="mt-1 text-[clamp(9px,0.78vw,12px)] text-ink-400">
                {article.sourceName} · {formatRelativeTime(article.publishedAt)}
              </p>
            </div>
          </a>
        ))}
      </div>
    </section>
  )
}
