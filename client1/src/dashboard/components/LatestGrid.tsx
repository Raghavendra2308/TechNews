import type { NewsArticle } from "../../news.types";
import { getCategoryLabel } from "../categoryLabels";
import { formatRelativeTime } from "../formatters";
import { LatestBadge } from "./LatestBadge";
import { NewsImage } from "./NewsImage";

export function LatestGrid({ articles }: { articles: NewsArticle[] }) {
  return (
    <section className="latest-section" aria-label="Latest news">
      <div className="latest-heading">
        <h2>Latest</h2>
        <span>{articles.length} stories</span>
      </div>
      <div className="latest-grid">
        {articles.slice(0, 3).map((article) => (
          <article className="latest-card" key={article.id}>
            <NewsImage article={article} />
            <div className="latest-shade" />
            <a href={article.url} target="_blank" rel="noreferrer">
              <div className="latest-card-labels">
                <span className="latest-card-category">{getCategoryLabel(article.category)}</span>
                <LatestBadge publishedAt={article.publishedAt} />
              </div>
              <h3>{article.title}</h3>
              <p>
                <strong>{article.source.name}</strong>
                <i>·</i>
                {formatRelativeTime(article.publishedAt)}
              </p>
            </a>
          </article>
        ))}
      </div>
    </section>
  );
}
