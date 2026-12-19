import type { NewsArticle } from "../../news.types";

export function LiveTicker({ articles }: { articles: NewsArticle[] }) {
  if (!articles.length) return null;

  return (
    <footer className="live-ticker" aria-label="Live news ticker">
      <span className="ticker-label">LIVE</span>
      <div className="ticker-window">
        <div className="ticker-track">
          {[0, 1].map((copy) => (
            <div className="ticker-copy" key={copy} aria-hidden={copy === 1}>
              {articles.slice(0, 10).map((article) => (
                <a
                  href={article.url}
                  target="_blank"
                  rel="noreferrer"
                  key={`${copy}-${article.id}`}
                  tabIndex={copy === 1 ? -1 : undefined}
                >
                  {article.title}
                </a>
              ))}
            </div>
          ))}
        </div>
      </div>
    </footer>
  );
}
