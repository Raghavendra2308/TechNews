import { useCallback, useEffect, useRef, useState } from "react";
import { useNewsDashboard } from "../useNewsDashboard";
import type { NewsArticle } from "../news.types";
import { DashboardHeader } from "./components/DashboardHeader";
import {
  FEATURE_ROTATION_INTERVAL_MS,
  FeaturedStory,
} from "./components/FeaturedStory";
import { LiveTicker } from "./components/LiveTicker";
import { OfficeEventBoard, useOfficeEvents } from "./components/OfficeEventBoard";

export function Dashboard() {
  const [now, setNow] = useState(() => new Date());
  const [currentFeaturedArticleId, setCurrentFeaturedArticleId] = useState<
    number | null
  >(null);
  const [featuredDescriptionScrollable, setFeaturedDescriptionScrollable] =
    useState(false);
  const dashboard = useNewsDashboard({});
  const officeEvents = useOfficeEvents();
  const hasOfficeEvents = officeEvents.upcomingEvents.length > 0;
  const featuredArticles = dashboard.featuredArticles;
  const featuredArticlesRef = useRef<NewsArticle[]>(featuredArticles);
  const hasNextFeaturedPageRef = useRef(dashboard.hasNextFeaturedPage);
  const pendingFeaturedIndexRef = useRef<number | null>(null);
  featuredArticlesRef.current = featuredArticles;
  hasNextFeaturedPageRef.current = dashboard.hasNextFeaturedPage;
  const hasMultipleFeatured = featuredArticles.length > 1;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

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
    if (!hasMultipleFeatured || featuredDescriptionScrollable) return;
    const timer = window.setInterval(
      advanceToNextArticle,
      FEATURE_ROTATION_INTERVAL_MS,
    );
    return () => window.clearInterval(timer);
  }, [
    advanceToNextArticle,
    featuredDescriptionScrollable,
    hasMultipleFeatured,
  ]);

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

  useEffect(() => {
    const handleRemoteNavigation = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest('input, textarea, select, [contenteditable="true"]')
      ) return;

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        moveFeatured(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        moveFeatured(1);
      }
    };

    window.addEventListener("keydown", handleRemoteNavigation);
    return () => window.removeEventListener("keydown", handleRemoteNavigation);
  }, [moveFeatured]);
  const tickerArticles =
    dashboard.articles.length > 0
      ? dashboard.articles
      : featuredArticles.slice(0, 10);

  return (
    <main className="dashboard-root">
      <DashboardHeader now={now} />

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
        <div
          className={`dashboard-content${hasOfficeEvents ? " has-office-events" : ""}`}
        >
          <section className="news-grid" aria-label="Top stories">
            {featuredArticle ? (
              <FeaturedStory
                key={featuredArticle.id}
                article={featuredArticle}
                isTrending={trendingIds.has(featuredArticle.id)}
                onPrevious={() => moveFeatured(-1)}
                onNext={() => moveFeatured(1)}
                onDescriptionScrollChange={setFeaturedDescriptionScrollable}
                canGoPrevious={featuredArticles.length > 0}
                canGoNext={
                  featuredIndex < featuredArticles.length - 1 ||
                  dashboard.hasNextFeaturedPage
                }
                showProgress={hasMultipleFeatured && !featuredDescriptionScrollable}
              />
            ) : (
              <div className="featured-empty">No featured story available.</div>
            )}
          </section>
          {hasOfficeEvents && (
            <OfficeEventBoard events={officeEvents.upcomingEvents} />
          )}
        </div>
      )}

      <LiveTicker articles={tickerArticles} />
    </main>
  );
}
