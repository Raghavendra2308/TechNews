import type { NewsTrendingArticle } from '../types'
import { formatRelativeTime } from '../../../shared/utils/time'

export function TrendingList({
  articles,
}: {
  articles: NewsTrendingArticle[]
}) {
  return (
    <aside
      className="flex min-h-0 flex-col gap-3 overflow-hidden rounded-2xl border border-line bg-ink-900/80 p-[clamp(14px,1.4vw,28px)]"
      aria-label="Trending now"
    >
      <div className="flex items-baseline justify-between">
        <span className="font-display text-[clamp(15px,1.3vw,24px)] text-ink-50">
          Trending
        </span>
        <small className="text-[clamp(11px,0.8vw,13px)] text-ink-400">
          2+ sources
        </small>
      </div>

      {articles.length > 0 ? (
        <ol className="flex min-h-0 flex-col gap-3 overflow-y-auto pr-1">
          {articles.slice(0, 5).map((item, index) => (
            <li key={item.article.id} className="flex items-start gap-3">
              <span className="font-display text-[clamp(15px,1.3vw,22px)] text-accent">
                {String(index + 1).padStart(2, '0')}
              </span>
              <a
                href={item.article.url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-w-0 flex-1"
              >
                <strong className="line-clamp-2 block text-[clamp(12px,0.95vw,16px)] text-ink-50">
                  {item.article.title}
                </strong>
                <span className="text-[clamp(10px,0.75vw,13px)] text-ink-400">
                  {item.article.sourceName} · {item.sourceCoverage} sources ·{' '}
                  {formatRelativeTime(item.article.publishedAt)}
                </span>
              </a>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-[clamp(12px,0.9vw,15px)] text-ink-400">
          No multi-source trends yet.
        </p>
      )}
    </aside>
  )
}
