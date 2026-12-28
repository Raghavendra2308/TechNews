import type { NewsArticle } from '../types'

export function LiveTicker({ articles }: { articles: NewsArticle[] }) {
  if (articles.length === 0) return null
  const items = articles.slice(0, 12)
  const dur = `${Math.max(items.length * 7, 40)}s`

  return (
    <footer
      className="dashboard-live-ticker flex shrink-0 items-stretch overflow-hidden rounded-[clamp(16px,1.6vw,26px)] border border-ink-700 bg-gradient-to-r from-[#10221f] via-ink-900 to-ink-900"
      aria-label="News update ticker">

      {/* Green label */}
      <div className="flex shrink-0 items-center gap-2
        bg-gradient-to-br from-[#3fe239] via-[#13b927] to-[#078c18] px-[clamp(14px,1.6vw,28px)]
        text-[clamp(13px,1.3vw,22px)] font-extrabold tracking-[.02em] text-white"
        style={{ width: '18%', paddingInline: '1.6vw', clipPath: 'polygon(0 0, 100% 0, 91% 100%, 0 100%)' }}>
        {/* broadcast waves icon */}
        <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth={1.6}
          className="h-4 w-4" aria-hidden="true">
          <circle cx="9" cy="12" r="1.5" fill="currentColor"/>
          <path d="M5.5 8.5a5 5 0 0 1 7 0"/>
          <path d="M2.5 5.5a9 9 0 0 1 13 0"/>
        </svg>
        NEWS UPDATE
      </div>

      {/* Scrolling headlines */}
      <div className="relative min-w-0 flex-1 overflow-hidden" aria-hidden="true">
        {/* left fade */}
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6
          bg-gradient-to-r from-ink-900 to-transparent" />
        {/* right fade */}
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-6
          bg-gradient-to-l from-ink-900 to-transparent" />

        <div className="ticker-inner flex h-full w-max items-center gap-8"
          style={{'--ticker-dur': dur} as React.CSSProperties}>
          {[0, 1].map(copy => (
            <div key={copy} className="flex shrink-0 items-center gap-8"
              aria-hidden={copy === 1}>
              {items.map((article, i) => (
                <span key={`${copy}-${article.id}`} className="flex items-center gap-8">
                  <a href={article.url} target="_blank" rel="noopener noreferrer"
                    tabIndex={copy === 1 ? -1 : undefined}
                    className="whitespace-nowrap text-[clamp(14px,1.35vw,23px)]
                      font-medium text-ink-100 hover:text-accent transition-colors">
                    {article.title}
                  </a>
                  {i < items.length - 1 && (
                    <span className="h-1 w-1 shrink-0 rounded-full bg-accent/50" />
                  )}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Right chevron */}
      <div className="flex shrink-0 items-center px-4 text-ink-500">
        <svg viewBox="0 0 10 18" fill="none" stroke="currentColor" strokeWidth={2}
          strokeLinecap="round" className="h-4 w-2.5" aria-hidden="true">
          <path d="M1 1l8 8-8 8"/>
        </svg>
      </div>
    </footer>
  )
}
