import type { NewsArticle } from "../../news.types";
import { GLOBAL_FALLBACK_IMAGE } from "../../../../server/src/config/imageConfig";
import { selectCategoryFallbackImage } from "../../../../server/src/services/imageSelection.service";

export { GLOBAL_FALLBACK_IMAGE };

export const getFallbackImage = (
  article: Pick<NewsArticle, "id" | "title" | "category">,
): string =>
  selectCategoryFallbackImage(article.category ?? "", String(article.id));
