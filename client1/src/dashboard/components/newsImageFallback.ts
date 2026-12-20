import type { NewsArticle } from "../../news.types";

export const GLOBAL_FALLBACK_IMAGE = "";

export const getFallbackImage = (
  _article: Pick<NewsArticle, "id" | "title" | "category">,
): string => "";

export const isCategoryFallbackImage = (
  image: string | null | undefined,
): boolean =>
  Boolean(image && /(?:^|\/)images\/categories\/[^/?#]+(?:$|[?#])/i.test(image));
