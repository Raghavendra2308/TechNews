import { useCallback, useEffect, useRef, useState } from "react";
import { useNewsDashboard } from "../useNewsDashboard";
import type { NewsArticle } from "../news.types";
import { DashboardHeader } from "./components/DashboardHeader";
import { FeaturedStory } from "./components/FeaturedStory";
import { LiveTicker } from "./components/LiveTicker";

const FEATURE_ROTATION_INTERVAL_MS = 15_000;

export function Dashboard() {
  const [theme, setTheme] = useState<"dark" | "light">(
    () => window.localStorage.getItem("techfeed-theme") === "light" ? "light" : "dark",
  );
  const [currentFeaturedArticleId, setCurrentFeaturedArticleId] = useState<
    number | null
  >(null);
  const dashboard = useNewsDashboard({});
  const featuredArticles = dashboard.featuredArticles;
  const featuredArticlesRef = useRef<NewsArticle[]>(featuredArticles);
  const hasNextFeaturedPageRef = useRef(dashboard.hasNextFeaturedPage);
  const pendingFeaturedIndexRef = useRef<number | null>(null);
  featuredArticlesRef.current = featuredArticles;
  hasNextFeaturedPageRef.current = dashboard.hasNextFeaturedPage;
  const hasMultipleFeatured = featuredArticles.length > 1;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("techfeed-theme", theme);
  }, [theme]);

  useEffect(() => {
    if (featuredArticles.length === 0) {
      setCurrentFeaturedArticleId(null);
      return;
    }

    if (
      !featuredArticles.some(
        (article) => article.id === currentFeaturedArticleId,
      )
    ) {
      setCurrentFeaturedArticleId(featuredArticles[0].id);
    }
  }, [currentFeaturedArticleId, featuredArticles]);

  useEffect(() => {
    const pendingIndex = pendingFeaturedIndexRef.current;
    if (pendingIndex === null) return;

    if (pendingIndex === -1) {
      if (dashboard.hasNextFeaturedPage || featuredArticles.length === 0) return;
      pendingFeaturedIndexRef.current = null;
      setCurrentFeaturedArticleId(featuredArticles[featuredArticles.length - 1].id);
      return;
    }

    if (!featuredArticles[pendingIndex]) return;

    pendingFeaturedIndexRef.current = null;
    setCurrentFeaturedArticleId(featuredArticles[pendingIndex].id);
  }, [dashboard.hasNextFeaturedPage, featuredArticles]);

  const advanceToNextArticle = useCallback(() => {
    const list = featuredArticlesRef.current;
    if (list.length < 2) return;

    const currentIndex = list.findIndex(
      (article) => article.id === currentFeaturedArticleId,
    );
    const nextIndex = currentIndex + 1;
    if (nextIndex < list.length) {
      setCurrentFeaturedArticleId(list[nextIndex].id);
      return;
    }
    if (hasNextFeaturedPageRef.current) return;
    setCurrentFeaturedArticleId(list[0].id);
  }, [currentFeaturedArticleId]);

  useEffect(() => {
    if (!hasMultipleFeatured) return;
    const timer = window.setInterval(
      advanceToNextArticle,
      FEATURE_ROTATION_INTERVAL_MS,
    );
    return () => window.clearInterval(timer);
  }, [advanceToNextArticle, hasMultipleFeatured]);

  const currentIndex = featuredArticles.findIndex(
    (article) => article.id === currentFeaturedArticleId,
  );
  const featuredIndex = currentIndex >= 0 ? currentIndex : 0;
  const featuredArticle = featuredArticles[featuredIndex] as
    | NewsArticle
    | undefined;
  const trendingIds = new Set(
    dashboard.trendingArticles.map(({ article }) => article.id),
  );

  const moveFeatured = useCallback(
    (direction: -1 | 1) => {
      const list = featuredArticlesRef.current;
      if (!list.length) return;
      const currentIndex = list.findIndex(
        (article) => article.id === currentFeaturedArticleId,
      );
      const startIndex = currentIndex >= 0 ? currentIndex : 0;
      const nextIndex = startIndex + direction;
      if (
        nextIndex >= list.length &&
        direction > 0 &&
        hasNextFeaturedPageRef.current
      ) {
        pendingFeaturedIndexRef.current = nextIndex;
        void dashboard.fetchNextFeaturedPage();
        return;
      }
      if (nextIndex < 0 && hasNextFeaturedPageRef.current) {
        pendingFeaturedIndexRef.current = -1;
        void dashboard.fetchNextFeaturedPage();
        return;
      }
      const wrappedIndex = (nextIndex + list.length) % list.length;
      setCurrentFeaturedArticleId(list[wrappedIndex].id);
    },
    [currentFeaturedArticleId, dashboard.fetchNextFeaturedPage],
  );

  const tickerArticles =
    dashboard.articles.length > 0
      ? dashboard.articles
      : featuredArticles.slice(0, 10);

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
                onPrevious={() => moveFeatured(-1)}
                onNext={() => moveFeatured(1)}
                canGoPrevious={featuredArticles.length > 0}
                canGoNext={
                  featuredIndex < featuredArticles.length - 1 ||
                  dashboard.hasNextFeaturedPage
                }
              />
            ) : (
              <div className="featured-empty">No featured story available.</div>
            )}
          </section>
        </div>
      )}

      <LiveTicker articles={tickerArticles} />
    </main>
  );
}
