import {
  groupNewsEventsWithMembers,
  rankNewsEventsByRecencyAndCoverage,
  type NewsEventCoverage,
  type NewsArticleCandidate,
} from "./newsDeduplication.service";
import {
  getTechnologyRelevanceScore,
  isTechnologyNews,
} from "./newsCategory.service";

const NEWS_LOOKBACK_DAYS = 3;
const MIN_TRENDING_SOURCE_COVERAGE = 2;
const DAY_MS = 24 * 60 * 60 * 1_000;

const kolkataDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const getKolkataDateKey = (date: Date): string => {
  const dateParts = new Map(
    kolkataDateFormatter
      .formatToParts(date)
      .map(({ type, value }) => [type, value]),
  );
  const year = dateParts.get("year");
  const month = dateParts.get("month");
  const day = dateParts.get("day");
  if (!year || !month || !day) {
    throw new Error("Could not determine the Asia/Kolkata calendar date");
  }

  return `${year}-${month}-${day}`;
};

export interface NewsDateWindow {
  todayStart: Date;
  recentStart: Date;
  now: Date;
}

export const getNewsDateWindow = (now = new Date()): NewsDateWindow => {
  if (!Number.isFinite(now.getTime())) {
    throw new RangeError("News date window requires a valid date");
  }

  const currentTime = new Date(now.getTime());
  const todayStart = new Date(`${getKolkataDateKey(now)}T00:00:00+05:30`);
  return {
    todayStart,
    recentStart: new Date(todayStart.getTime() - NEWS_LOOKBACK_DAYS * DAY_MS),
    now: currentTime,
  };
};

const compareByPublicationDate = (
  left: { publishedAt: Date; id: number },
  right: { publishedAt: Date; id: number },
): number =>
  right.publishedAt.getTime() - left.publishedAt.getTime() ||
  right.id - left.id;

export const selectNewsSections = <
  T extends NewsArticleCandidate,
>(
  articles: T[],
  dateWindow: NewsDateWindow,
): {
  latestArticles: T[];
  featuredArticles: T[];
  featured: T | null;
  trending: NewsEventCoverage<T>[];
} => {
  const eligibleArticles = articles.filter(({ publishedAt }) => {
    const publishedAtMs = publishedAt.getTime();
    return (
      Number.isFinite(publishedAtMs) &&
      publishedAtMs >= dateWindow.recentStart.getTime() &&
      publishedAtMs <= dateWindow.now.getTime()
    );
  });
  const eventGroups = groupNewsEventsWithMembers(eligibleArticles);
  const featuredGroups = groupNewsEventsWithMembers(
    eligibleArticles.filter(({ title, description }) =>
      isTechnologyNews(title, description),
    ),
  );
  const latestGroupEntries = eventGroups.flatMap((group) => {
    const todayArticles = group.members
      .filter(
        ({ publishedAt }) =>
          publishedAt.getTime() >= dateWindow.todayStart.getTime() &&
          publishedAt.getTime() <= dateWindow.now.getTime(),
      )
      .sort(compareByPublicationDate);
    const latestArticle = todayArticles[0];

    return latestArticle
      ? [{ group, article: latestArticle }]
      : [];
  });
  const latestGroups = latestGroupEntries.map(({ group, article }) => ({
    ...group,
    article,
    latestPublishedAt: article.publishedAt,
  }));
  latestGroups.sort((left, right) =>
    compareByPublicationDate(left.article, right.article),
  );

  const trending = rankNewsEventsByRecencyAndCoverage(
    eventGroups.filter(
      (group) => group.sourceCoverage >= MIN_TRENDING_SOURCE_COVERAGE,
    ),
    dateWindow.now,
    5,
  );
  const featuredArticles = featuredGroups
    .map((event) => {
      const ageHours = Math.max(
        0,
        dateWindow.now.getTime() -
          (event.latestPublishedAt ?? event.article.publishedAt).getTime(),
      ) / 3_600_000;
      const recencyScore = Math.exp(-ageHours / 72);
      const coverageScore = Math.min(
        Math.log2(Math.max(1, event.sourceCoverage)) / Math.log2(5),
        1,
      );
      const relevanceScore = getTechnologyRelevanceScore(
        event.article.title,
        event.article.description,
      );

      return {
        event,
        score:
          relevanceScore * 0.5 +
          recencyScore * 0.3 +
          coverageScore * 0.2,
      };
    })
    .sort(
      (left, right) =>
        (right.event.latestPublishedAt?.getTime() ??
          right.event.article.publishedAt.getTime()) -
          (left.event.latestPublishedAt?.getTime() ??
            left.event.article.publishedAt.getTime()) ||
        right.score - left.score ||
        compareByPublicationDate(left.event.article, right.event.article),
    )
    .map(({ event }) => event.article);

  return {
    latestArticles: latestGroups.map(({ article }) => article),
    featuredArticles,
    featured: featuredArticles[0] ?? null,
    trending,
  };
};
