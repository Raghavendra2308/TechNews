import type { NewsArticle } from '../types'
import { toPlainText } from '../../../shared/utils/text'

export function LiveTicker({ articles }: { articles: NewsArticle[] }) {
  if (articles.length === 0) return null
  const items = articles
  const dur = `${Math.max(items.length * 7, 40)}s`

  return (
    <footer
      className="dashboard-live-ticker"
      aria-label="News update ticker">

      <div className="dashboard-ticker-label whitespace-nowrap">
        <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth={1.6}
          aria-hidden="true">
          <circle cx="9" cy="12" r="1.5" fill="currentColor"/>
          <path d="M5.5 8.5a5 5 0 0 1 7 0"/>
          <path d="M2.5 5.5a9 9 0 0 1 13 0"/>
        </svg>
        NEWS UPDATES
      </div>

      <div className="dashboard-ticker-window" aria-label="Latest headlines">
        <div className="dashboard-ticker-fade dashboard-ticker-fade--left" aria-hidden="true" />
        <div className="dashboard-ticker-fade dashboard-ticker-fade--right" aria-hidden="true" />

        <div className="ticker-inner"
          style={{'--ticker-dur': dur} as React.CSSProperties}>
          {[0, 1].map(copy => (
            <div key={copy} className="dashboard-ticker-copy"
              aria-hidden={copy === 1}>
              {items.map((article, i) => (
                <span key={`${copy}-${article.id}`} className="dashboard-ticker-item">
                  <a href={article.url} target="_blank" rel="noopener noreferrer"
                    tabIndex={copy === 1 ? -1 : undefined}
                    className="dashboard-ticker-link">
                    {toPlainText(article.title)}
                  </a>
                  {i < items.length - 1 && (
                    <span className="dashboard-ticker-separator" aria-hidden="true" />
                  )}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="dashboard-ticker-chevron" aria-hidden="true">
        <svg viewBox="0 0 10 18" fill="none" stroke="currentColor" strokeWidth={2}
          strokeLinecap="round">
          <path d="M1 1l8 8-8 8"/>
        </svg>
      </div>
    </footer>
  )
}
