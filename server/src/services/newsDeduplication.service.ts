export interface NewsArticleCandidate {
  id: number;
  title: string;
  description: string | null;
  url: string;
  image: string | null;
  publishedAt: Date;
  source: {
    name: string;
  };
}

export interface NewsEventCoverage<T> {
  article: T;
  sourceCoverage: number;
  latestPublishedAt?: Date;
}

export interface NewsEventGroup<T> extends NewsEventCoverage<T> {
  members: T[];
  latestPublishedAt: Date;
}

interface ArticleFeatures {
  titleTokens: Set<string>;
  descriptionTokens: Set<string>;
  anchors: Set<string>;
  entities: Set<string>;
  modelIdentifiers: Set<string>;
  events: Set<string>;
}

interface PreparedArticle<T extends NewsArticleCandidate> {
  article: T;
  features: ArticleFeatures;
  normalizedUrl: string | null;
}

interface ArticleGroup<T extends NewsArticleCandidate> {
  anchor: PreparedArticle<T>;
  members: PreparedArticle<T>[];
  representative: PreparedArticle<T>;
  order: number;
}

const STOP_WORDS = new Set([
  "a",
  "about",
  "after",
  "against",
  "all",
  "also",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "been",
  "before",
  "being",
  "between",
  "by",
  "can",
  "could",
  "do",
  "for",
  "from",
  "had",
  "has",
  "have",
  "he",
  "her",
  "his",
  "how",
  "in",
  "into",
  "is",
  "it",
  "its",
  "more",
  "most",
  "new",
  "not",
  "of",
  "on",
  "one",
  "or",
  "our",
  "out",
  "over",
  "she",
  "such",
  "than",
  "that",
  "the",
  "their",
  "them",
  "these",
  "they",
  "this",
  "those",
  "through",
  "to",
  "under",
  "up",
  "us",
  "was",
  "we",
  "were",
  "what",
  "when",
  "where",
  "which",
  "who",
  "will",
  "with",
  "would",
  "you",
]);

const GENERIC_TOKENS = new Set([
  "according",
  "announce",
  "announced",
  "announces",
  "company",
  "companies",
  "firm",
  "firms",
  "latest",
  "news",
  "platform",
  "platforms",
  "product",
  "products",
  "report",
  "reported",
  "reports",
  "service",
  "services",
  "startup",
  "startups",
  "system",
  "systems",
  "tech",
  "technology",
  "update",
  "updates",
]);

const ENTITY_STOP_WORDS = new Set([
  "a",
  "ai",
  "an",
  "after",
  "all",
  "are",
  "as",
  "at",
  "before",
  "but",
  "ceo",
  "could",
  "cto",
  "cfo",
  "how",
  "inc",
  "in",
  "it",
  "its",
  "ltd",
  "new",
  "of",
  "on",
  "one",
  "the",
  "this",
  "today",
  "us",
  "what",
  "when",
  "where",
  "who",
  "why",
]);

const EVENT_PATTERNS: Array<[string, RegExp]> = [
  [
    "acquisition",
    /\b(acquir\w*|acquisit\w*|buy|buys|bought|purchas\w*|merg\w*|takeover)\b/,
  ],
  [
    "launch",
    /\b(launch\w*|unveil\w*|introduc\w*|releas\w*|rollout|debut\w*|ship\w*)\b/,
  ],
  [
    "funding",
    /\b(invest\w*|fund\w*|rais\w*|financ\w*|valuation)\b/,
  ],
  [
    "workforce",
    /\b(layoff\w*|laid off|job cuts?|workforce reduction\w*|staff cuts?)\b/,
  ],
  [
    "security",
    /\b(hack\w*|breach\w*|ransomware|cyberattack\w*|exploit\w*|vulnerabilit\w*)\b/,
  ],
  [
    "outage",
    /\b(outage\w*|disrupt\w*|downtime|service down|service interruption\w*)\b/,
  ],
  [
    "legal",
    /\b(lawsuit\w*|sue\w*|court\w*|settle\w*|regulat\w*|ban\w*|ruling\w*)\b/,
  ],
  [
    "recall",
    /\b(recall\w*|withdraw\w*|pull\w* from market)\b/,
  ],
  [
    "earnings",
    /\b(earnings|revenue|profit\w*|sales|forecast\w*|quarterly results)\b/,
  ],
];

const normalizeText = (value: string): string =>
  value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/([a-z])[-\u2010-\u2015](?=\d)/giu, "$1")
    .replace(/\b([a-z]{2,})\s+(\d{1,3})\b/giu, "$1$2")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const tokenize = (value: string): Set<string> =>
  new Set(
    normalizeText(value)
      .split(" ")
      .filter(
        (token) =>
          token.length > 0 &&
          !STOP_WORDS.has(token) &&
          (token.length > 2 || /\d/.test(token)),
      ),
  );

const extractEntities = (value: string): Set<string> => {
  const candidates =
    value.match(/\b[A-Z][A-Za-z0-9]*(?:[-'][A-Za-z0-9]+)*\b/g) ?? [];

  return new Set(
    candidates
      .flatMap((candidate) => [...tokenize(candidate)])
      .filter(
        (token) =>
          !ENTITY_STOP_WORDS.has(token) &&
          !GENERIC_TOKENS.has(token) &&
          (token.length > 2 || /\d/.test(token)),
      ),
  );
};

const normalizeArticleUrl = (value: string): string | null => {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;

    url.protocol = "https:";
    url.hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    url.port = "";
    url.hash = "";
    url.pathname = url.pathname.replace(/\/+$/, "") || "/";
    for (const key of [...url.searchParams.keys()]) {
      if (
        /^utm_/i.test(key) ||
        /^(fbclid|gclid|dclid|mc_cid|mc_eid|ref|ref_src)$/i.test(key)
      ) {
        url.searchParams.delete(key);
      }
    }
    url.searchParams.sort();

    return `${url.hostname}${url.pathname}${url.search}`;
  } catch {
    return null;
  }
};

const getModelIdentifiers = (tokens: Set<string>): Set<string> =>
  new Set(
    [...tokens].filter(
      (token) => token.length >= 4 && /[a-z]/.test(token) && /\d/.test(token),
    ),
  );

const getEventTypes = (title: string): Set<string> => {
  const normalizedTitle = normalizeText(title);

  return new Set(
    EVENT_PATTERNS
      .filter(([, pattern]) => pattern.test(normalizedTitle))
      .map(([eventType]) => eventType),
  );
};

const buildFeatures = (article: NewsArticleCandidate): ArticleFeatures => {
  const titleTokens = tokenize(article.title);
  const descriptionTokens = tokenize(article.description ?? "");
  const entities = extractEntities(
    `${article.title} ${article.description ?? ""}`,
  );
  const eventTypes = getEventTypes(
    `${article.title} ${article.description ?? ""}`,
  );

  return {
    titleTokens,
    descriptionTokens,
    anchors: new Set(
      [...titleTokens].filter(
        (token) =>
          !GENERIC_TOKENS.has(token) &&
          !EVENT_PATTERNS.some(([, pattern]) => pattern.test(token)),
      ),
    ),
    entities,
    modelIdentifiers: getModelIdentifiers(titleTokens),
    events: eventTypes,
  };
};

const intersectionSize = (left: Set<string>, right: Set<string>): number =>
  [...left].filter((value) => right.has(value)).length;

const diceSimilarity = (left: Set<string>, right: Set<string>): number => {
  if (left.size === 0 || right.size === 0) return 0;
  return (2 * intersectionSize(left, right)) / (left.size + right.size);
};

const hasConflictingModelIdentifiers = (
  left: Set<string>,
  right: Set<string>,
): boolean => {
  if (left.size === 0 || right.size === 0) return false;

  return ![...left].some((leftIdentifier) =>
    right.has(leftIdentifier),
  );
};

const getDuplicateScore = (
  left: PreparedArticle<NewsArticleCandidate>,
  right: PreparedArticle<NewsArticleCandidate>,
): number | null => {
  if (
    left.normalizedUrl !== null &&
    left.normalizedUrl === right.normalizedUrl
  ) {
    return 2;
  }

  const commonEventCount = intersectionSize(
    left.features.events,
    right.features.events,
  );
  if (
    left.features.events.size > 0 &&
    right.features.events.size > 0 &&
    commonEventCount === 0
  ) {
    return null;
  }

  if (
    hasConflictingModelIdentifiers(
      left.features.modelIdentifiers,
      right.features.modelIdentifiers,
    )
  ) {
    return null;
  }

  const titleSimilarity = diceSimilarity(
    left.features.titleTokens,
    right.features.titleTokens,
  );
  const descriptionSimilarity = diceSimilarity(
    left.features.descriptionTokens,
    right.features.descriptionTokens,
  );
  const sharedTitleTokens = intersectionSize(
    left.features.titleTokens,
    right.features.titleTokens,
  );
  const sharedEntities = intersectionSize(
    left.features.entities,
    right.features.entities,
  );
  const sharedAnchors = intersectionSize(
    left.features.anchors,
    right.features.anchors,
  );

  if (titleSimilarity >= 0.98 && sharedTitleTokens >= 3) {
    return 1.8;
  }

  const isNearDuplicate =
    (titleSimilarity >= 0.88 && sharedTitleTokens >= 4) ||
    (sharedEntities >= 2 &&
      commonEventCount > 0 &&
      titleSimilarity >= 0.22) ||
    (sharedEntities >= 2 &&
      titleSimilarity >= 0.25 &&
      descriptionSimilarity >= 0.52) ||
    (sharedEntities >= 1 &&
      commonEventCount > 0 &&
      titleSimilarity >= 0.55 &&
      descriptionSimilarity >= 0.34) ||
    (sharedAnchors >= 3 &&
      titleSimilarity >= 0.68 &&
      descriptionSimilarity >= 0.2);

  if (!isNearDuplicate) return null;

  return (
    titleSimilarity * 0.55 +
    descriptionSimilarity * 0.25 +
    Math.min(sharedEntities, 4) * 0.03 +
    Math.min(sharedAnchors, 4) * 0.02 +
    (commonEventCount > 0 ? 0.08 : 0)
  );
};

const isHttpUrl = (value: string | null): boolean => {
  if (!value) return false;

  try {
    const protocol = new URL(value).protocol;
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
};

const getRepresentativeQuality = (
  article: NewsArticleCandidate,
): number => {
  const description = article.description?.trim() ?? "";
  const hasDescription =
    description.length >= 30 &&
    normalizeText(description) !== "no description available";
  const hasPublicationDate =
    Number.isFinite(article.publishedAt.getTime());

  return (
    (isHttpUrl(article.image) ? 4 : 0) +
    (hasDescription ? Math.min(description.length, 360) / 120 : 0) +
    (article.source.name.trim() && isHttpUrl(article.url) ? 1 : 0) +
    (hasPublicationDate ? 1 : 0)
  );
};

const compareByPublicationDate = (
  left: NewsArticleCandidate,
  right: NewsArticleCandidate,
): number =>
  right.publishedAt.getTime() - left.publishedAt.getTime() ||
  right.id - left.id;

export const groupNewsEventsWithMembers = <
  T extends NewsArticleCandidate,
>(
  articles: T[],
): NewsEventGroup<T>[] => {
  const preparedArticles = articles
    .map((article) => ({
      article,
      features: buildFeatures(article),
      normalizedUrl: normalizeArticleUrl(article.url),
    }))
    .sort((left, right) =>
      compareByPublicationDate(left.article, right.article),
    );
  const groups: Array<ArticleGroup<T>> = [];
  const groupsByFeature = new Map<string, Set<ArticleGroup<T>>>();

  for (const candidate of preparedArticles) {
    const candidateGroups = new Set<ArticleGroup<T>>();
    const candidateFeatures = new Set([
      ...candidate.features.titleTokens,
      ...candidate.features.entities,
      ...candidate.features.anchors,
      ...(candidate.normalizedUrl
        ? [`url:${candidate.normalizedUrl}`]
        : []),
    ]);

    for (const feature of candidateFeatures) {
      for (const group of groupsByFeature.get(feature) ?? []) {
        candidateGroups.add(group);
      }
    }

    const matchingGroups = [...candidateGroups]
      .sort((left, right) => left.order - right.order)
      .map((group) => {
        if (
          group.members.some(
            ({ normalizedUrl }) =>
              normalizedUrl !== null &&
              normalizedUrl === candidate.normalizedUrl,
          )
        ) {
          return { group, score: 2 };
        }
        let bestGroupScore: number | null = null;
        for (const member of group.members) {
          const score = getDuplicateScore(member, candidate);
          if (
            score !== null &&
            (bestGroupScore === null || score > bestGroupScore)
          ) {
            bestGroupScore = score;
          }
        }
        return { group, score: bestGroupScore };
      })
      .filter(
        (match): match is { group: ArticleGroup<T>; score: number } =>
          match.score !== null,
      )
      .sort(
        (left, right) =>
          right.score - left.score || left.group.order - right.group.order,
      );

    const bestMatch = matchingGroups[0];

    if (!bestMatch) {
      const group: ArticleGroup<T> = {
        anchor: candidate,
        members: [candidate],
        representative: candidate,
        order: groups.length,
      };
      groups.push(group);

      const anchorFeatures = new Set([
        ...candidate.features.titleTokens,
        ...candidate.features.entities,
        ...candidate.features.anchors,
      ]);
      for (const feature of anchorFeatures) {
        const indexedGroups = groupsByFeature.get(feature) ?? new Set();
        indexedGroups.add(group);
        groupsByFeature.set(feature, indexedGroups);
      }
      if (candidate.normalizedUrl) {
        const urlFeature = `url:${candidate.normalizedUrl}`;
        const indexedGroups = groupsByFeature.get(urlFeature) ?? new Set();
        indexedGroups.add(group);
        groupsByFeature.set(urlFeature, indexedGroups);
      }
      continue;
    }

    bestMatch.group.members.push(candidate);
    if (candidate.normalizedUrl) {
      const urlFeature = `url:${candidate.normalizedUrl}`;
      const indexedGroups = groupsByFeature.get(urlFeature) ?? new Set();
      indexedGroups.add(bestMatch.group);
      groupsByFeature.set(urlFeature, indexedGroups);
    }
    if (
      getRepresentativeQuality(candidate.article) >
      getRepresentativeQuality(bestMatch.group.representative.article)
    ) {
      bestMatch.group.representative = candidate;
    }
  }

  return groups
    .map(({ representative, members }) => ({
      article: representative.article,
      sourceCoverage: new Set(
        members.map(({ article }) => article.source.name.trim().toLowerCase()),
      ).size,
      latestPublishedAt: members[0].article.publishedAt,
      members: members.map(({ article }) => article),
    }))
    .sort((left, right) =>
      compareByPublicationDate(left.article, right.article),
    );
};

export const deduplicateNewsEventsWithCoverage = <
  T extends NewsArticleCandidate,
>(
  articles: T[],
): NewsEventCoverage<T>[] =>
  groupNewsEventsWithMembers(articles).map(
    ({ article, sourceCoverage }) => ({ article, sourceCoverage }),
  );

export const deduplicateNewsEvents = <T extends NewsArticleCandidate>(
  articles: T[],
): T[] =>
  deduplicateNewsEventsWithCoverage(articles).map(({ article }) => article);

const TRENDING_RECENCY_WEIGHT = 0.7;
const TRENDING_COVERAGE_WEIGHT = 0.3;
const TRENDING_RECENCY_DECAY_HOURS = 48;
const TRENDING_COVERAGE_CAP = 5;

export const rankNewsEventsByRecencyAndCoverage = <
  T extends NewsArticleCandidate,
>(
  events: NewsEventCoverage<T>[],
  now: Date = new Date(),
  limit = 6,
): NewsEventCoverage<T>[] =>
  events
    .map((event) => {
      const ageHours = Math.max(
        0,
        now.getTime() -
          (event.latestPublishedAt ?? event.article.publishedAt).getTime(),
      ) / 3_600_000;
      const recencyScore = Math.exp(
        -ageHours / TRENDING_RECENCY_DECAY_HOURS,
      );
      const coverageScore = Math.min(
        Math.log2(Math.max(1, event.sourceCoverage)) /
          Math.log2(TRENDING_COVERAGE_CAP),
        1,
      );

      return {
        ...event,
        rankingScore:
          TRENDING_RECENCY_WEIGHT * recencyScore +
          TRENDING_COVERAGE_WEIGHT * coverageScore,
      };
    })
    .sort(
      (left, right) =>
        right.rankingScore - left.rankingScore ||
        compareByPublicationDate(left.article, right.article),
    )
    .slice(0, limit)
    .map(({ article, sourceCoverage }) => ({ article, sourceCoverage }));

export const deduplicateAndPaginateNews = <
  T extends NewsArticleCandidate,
>(
  articles: T[],
  page: number,
  limit: number,
) => paginateNewsArticles(deduplicateNewsEvents(articles), page, limit);

export const paginateNewsArticles = <T>(
  uniqueArticles: T[],
  page: number,
  limit: number,
) => {
  const total = uniqueArticles.length;
  const totalPages = Math.ceil(total / limit);

  return {
    articles: uniqueArticles.slice((page - 1) * limit, page * limit),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
    },
  };
};
