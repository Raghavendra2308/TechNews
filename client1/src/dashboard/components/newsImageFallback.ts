import type { NewsArticle } from "../../news.types";

export const GLOBAL_FALLBACK_IMAGE = "";

export const getFallbackImage = (
  _article: Pick<NewsArticle, "id" | "title" | "category">,
): string => "";
