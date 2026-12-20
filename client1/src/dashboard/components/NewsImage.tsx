import { useEffect, useState } from "react";
import type { NewsArticle } from "../../news.types";
import {
  getFallbackImage,
  GLOBAL_FALLBACK_IMAGE,
  isCategoryFallbackImage,
} from "./newsImageFallback";

export function NewsImage({ article, eager = false, className = "", neutralFallback = false }: {
  article: NewsArticle;
  eager?: boolean;
  className?: string;
  neutralFallback?: boolean;
}) {
  const providedUrl = article.image?.trim();
  const originalUrl = neutralFallback && isCategoryFallbackImage(providedUrl)
    ? undefined
    : providedUrl;
  const fallbackUrl = getFallbackImage(article);
  const imageCandidates = [...new Set(
    [originalUrl, fallbackUrl, GLOBAL_FALLBACK_IMAGE].filter(
      (url): url is string => Boolean(url),
    ),
  )];
  const [currentUrl, setCurrentUrl] = useState(imageCandidates[0] ?? "");

  useEffect(() => {
    setCurrentUrl(imageCandidates[0] ?? "");
  }, [article.id, originalUrl, fallbackUrl]);

  if (!currentUrl) {
    return <div className={`news-image-fallback ${className}`} aria-hidden="true" />;
  }

  return (
    <img
      key={`${article.id}-${currentUrl}`}
      className={className}
      src={currentUrl}
      alt=""
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      referrerPolicy="strict-origin-when-cross-origin"
      onError={() => {
        const currentIndex = imageCandidates.indexOf(currentUrl);
        setCurrentUrl(imageCandidates[currentIndex + 1] ?? "");
      }}
    />
  );
}
