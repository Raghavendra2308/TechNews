import { useEffect, useRef, useState } from "react";
import { useNewsDashboard } from "../useNewsDashboard";
import type { NewsArticle } from "../news.types";
import { DashboardHeader } from "./components/DashboardHeader";
import { FeaturedStory } from "./components/FeaturedStory";
import { LiveTicker } from "./components/LiveTicker";

export function Dashboard() {
  const [theme, setTheme] = useState<"dark" | "light">(
    () => window.localStorage.getItem("techfeed-theme") === "light" ? "light" : "dark",
  );
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const dashboard = useNewsDashboard({});
  const featuredArticles = dashboard.featuredArticles;
  const currentArticleIdRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("techfeed-theme", theme);
  }, [theme]);

  useEffect(() => {
    if (dashboard.featuredArticles.length < 2) return;
    const timer = window.setInterval(
      () => setFeaturedIndex((index) =>
        (index + 1) % dashboard.featuredArticles.length,
      ),
      15_000,
    );
    return () => window.clearInterval(timer);
  }, [dashboard.featuredArticles.length]);

  useEffect(() => {
    if (!featuredArticles.length) {
      currentArticleIdRef.current = null;
      setFeaturedIndex(0);
      return;
    }

    const currentId = currentArticleIdRef.current;
    if (currentId !== null) {
      const retainedIndex = featuredArticles.findIndex(
        (article) => article.id === currentId,
      );
      if (retainedIndex >= 0) {
        setFeaturedIndex(retainedIndex);
        return;
      }
    }

    if (featuredIndex >= featuredArticles.length) {
      setFeaturedIndex(0);
    }
  }, [featuredArticles, featuredIndex]);

  const latestArticleIds = new Set(dashboard.latestArticleIds);
  const featuredArticle = featuredArticles[featuredIndex % featuredArticles.length] as
    | NewsArticle
    | undefined;
  if (featuredArticle) {
    currentArticleIdRef.current = featuredArticle.id;
  }
  const trendingIds = new Set(
    dashboard.trendingArticles.map(({ article }) => article.id),
  );

  const moveFeatured = (direction: -1 | 1) => {
    if (!featuredArticles.length) return;
    setFeaturedIndex((index) =>
      (index + direction + featuredArticles.length) % featuredArticles.length,
    );
  };

  return (
    <main className="dashboard-root" data-theme={theme}>
      <DashboardHeader
        theme={theme}
        onThemeChange={() => setTheme((current) =>
          current === "dark" ? "light" : "dark",
        )}
      />

      {dashboard.isPending ? (
        <div className="dashboard-loading" aria-busy="true">
          Loading news
        </div>
      ) : dashboard.isError ? (
        <div className="dashboard-error" role="alert">
          <span>News feed unavailable.</span>
          <button type="button" onClick={() => void dashboard.refetch()}>
            Retry
          </button>
        </div>
      ) : (
        <div className="dashboard-content">
          <section className="news-grid" aria-label="Top stories">
            {featuredArticle ? (
              <FeaturedStory
                key={featuredArticle.id}
                article={featuredArticle}
                isTrending={trendingIds.has(featuredArticle.id)}
                isLatest={latestArticleIds.has(featuredArticle.id)}
                onPrevious={() => moveFeatured(-1)}
                onNext={() => moveFeatured(1)}
                activeIndex={featuredIndex % featuredArticles.length}
                totalStories={featuredArticles.length}
              />
            ) : (
              <div className="featured-empty">No featured story available.</div>
            )}
          </section>
        </div>
      )}

      <LiveTicker articles={dashboard.articles} />
    </main>
  );
}
