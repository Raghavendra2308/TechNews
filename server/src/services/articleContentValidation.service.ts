const GENERIC_TITLES = new Set([
  "article",
  "breaking news",
  "home",
  "latest",
  "latest news",
  "news",
  "news update",
  "read more",
  "tech now",
  "tech news",
  "tech update",
  "technology news",
  "technology now",
  "technology update",
  "top news",
  "top stories",
  "untitled",
]);

const TITLE_STOP_WORDS = new Set([
  "a",
  "about",
  "after",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "been",
  "before",
  "being",
  "but",
  "by",
  "company",
  "daily",
  "digest",
  "for",
  "from",
  "has",
  "headlines",
  "have",
  "how",
  "in",
  "into",
  "is",
  "it",
  "its",
  "latest",
  "new",
  "news",
  "now",
  "of",
  "on",
  "or",
  "platform",
  "report",
  "tech",
  "the",
  "their",
  "this",
  "technology",
  "today",
  "to",
  "update",
  "updates",
  "was",
  "what",
  "when",
  "with",
  "announced",
]);

const SHORT_TITLE_TOKENS = new Set([
  "ai",
  "ar",
  "c",
  "cpu",
  "gpu",
  "go",
  "ios",
  "os",
  "ui",
  "ux",
  "vr",
  "5g",
  "6g",
]);

const normalizeText = (value: string): string =>
  value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const getMeaningfulTokens = (value: string): Set<string> =>
  new Set(
    normalizeText(value)
      .split(" ")
      .filter(
        (token) =>
          token.length > 0 &&
          !TITLE_STOP_WORDS.has(token) &&
          (token.length >= 3 ||
            SHORT_TITLE_TOKENS.has(token) ||
            /\d/.test(token)),
      ),
  );

export const isUsableArticleTitle = (title: string): boolean => {
  const normalizedTitle = normalizeText(title);
  return (
    normalizedTitle.length > 0 &&
    !GENERIC_TITLES.has(normalizedTitle) &&
    getMeaningfulTokens(normalizedTitle).size > 0
  );
};

export const filterArticlesWithUsableTitles = <
  T extends { title: string },
>(
  articles: T[],
): T[] => articles.filter(({ title }) => isUsableArticleTitle(title));

export const titlesMatchSufficiently = (
  articleTitle: string,
  pageTitle: string,
): boolean => {
  if (!isUsableArticleTitle(articleTitle) || !isUsableArticleTitle(pageTitle)) {
    return false;
  }

  const articleTokens = getMeaningfulTokens(articleTitle);
  const pageTokens = getMeaningfulTokens(pageTitle);
  const sharedTokenCount = [...articleTokens].filter((token) =>
    pageTokens.has(token),
  ).length;

  if (articleTokens.size === 1 && pageTokens.size === 1) {
    return sharedTokenCount === 1;
  }
  return sharedTokenCount >= 2;
};
