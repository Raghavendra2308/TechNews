import { useEffect, useState } from "react";
import type { NewsArticle } from "../../news.types";
import { getFallbackImage } from "./newsImageFallback";

export function NewsImage({ article, eager = false, className = "" }: {
  article: NewsArticle;
  eager?: boolean;
  className?: string;
}) {
  const originalUrl = article.image?.trim();
  const fallbackUrl = getFallbackImage(article);
  const [currentUrl, setCurrentUrl] = useState(originalUrl || fallbackUrl);
  const [failedUrl, setFailedUrl] = useState<string>();

  useEffect(() => {
    setFailedUrl(undefined);
    setCurrentUrl(originalUrl || fallbackUrl);
  }, [article.id, originalUrl, fallbackUrl]);

  if (!currentUrl || failedUrl === currentUrl) {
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
      referrerPolicy="no-referrer"
      onError={() => {
        if (currentUrl !== fallbackUrl) {
          setFailedUrl(currentUrl);
          setCurrentUrl(fallbackUrl);
          return;
        }
        setFailedUrl(currentUrl);
      }}
    />
  );
}
