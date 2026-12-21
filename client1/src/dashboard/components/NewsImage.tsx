import { useEffect, useState } from "react";
import type { NewsArticle } from "../../news.types";
import {
  getFallbackImage,
  GLOBAL_FALLBACK_IMAGE,
  isCategoryFallbackImage,
} from "./newsImageFallback";

export function NewsImage({ article, eager = false, className = "" }: {
  article: NewsArticle;
  eager?: boolean;
  className?: string;
}) {
  const originalUrl = article.image?.trim();
  const startsWithCategoryFallback =
    !originalUrl || isCategoryFallbackImage(originalUrl);
  const [imageState, setImageState] = useState(() => {
    const fallbackUrl = startsWithCategoryFallback
      ? getFallbackImage(article)
      : null;
    return {
      currentUrl: fallbackUrl ?? originalUrl ?? "",
      fallbackUrl,
    };
  });

  useEffect(() => {
    const fallbackUrl = startsWithCategoryFallback
      ? getFallbackImage(article)
      : null;
    setImageState({
      currentUrl: fallbackUrl ?? originalUrl ?? "",
      fallbackUrl,
    });
  }, [article.id, article.category, originalUrl, startsWithCategoryFallback]);

  if (!imageState.currentUrl) {
    return <div className={`news-image-fallback ${className}`} aria-hidden="true" />;
  }

  return (
    <img
      key={`${article.id}-${imageState.currentUrl}`}
      className={className}
      src={imageState.currentUrl}
      alt=""
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      referrerPolicy="strict-origin-when-cross-origin"
      onError={() => {
        setImageState((state) => {
          if (state.fallbackUrl && state.currentUrl === state.fallbackUrl) {
            return {
              ...state,
              currentUrl:
                state.currentUrl === GLOBAL_FALLBACK_IMAGE
                  ? ""
                  : GLOBAL_FALLBACK_IMAGE,
            };
          }

          if (originalUrl && state.currentUrl === originalUrl) {
            const fallbackUrl = getFallbackImage(article);
            return {
              currentUrl:
                fallbackUrl === state.currentUrl
                  ? GLOBAL_FALLBACK_IMAGE
                  : fallbackUrl,
              fallbackUrl,
            };
          }

          return {
            ...state,
            currentUrl:
              state.currentUrl === GLOBAL_FALLBACK_IMAGE
                ? ""
                : GLOBAL_FALLBACK_IMAGE,
          };
        });
      }}
    />
  );
}
