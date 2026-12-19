import type { NewsTrendingArticle } from "../../news.types";
import { formatRelativeTime } from "../formatters";

export function TrendingList({ articles }: { articles: NewsTrendingArticle[] }) {
  return (
    <aside className="trending-list" aria-label="Trending now">
      <div className="panel-heading">
        <span>Trending</span>
        <small>2+ sources</small>
      </div>

      {articles.length ? (
        <ol>
          {articles.slice(0, 5).map((item, index) => (
            <li key={item.article.id}>
              <span className="trend-number">{String(index + 1).padStart(2, "0")}</span>
              <a href={item.article.url} target="_blank" rel="noreferrer">
                <strong>{item.article.title}</strong>
                <span>
                  {item.article.source.name}
                  <i>·</i>
                  {item.sourceCoverage} sources
                  <i>·</i>
                  {formatRelativeTime(item.article.publishedAt)}
                </span>
              </a>
            </li>
          ))}
        </ol>
      ) : (
        <p className="panel-empty">No multi-source trends available yet.</p>
      )}
    </aside>
  );
}
