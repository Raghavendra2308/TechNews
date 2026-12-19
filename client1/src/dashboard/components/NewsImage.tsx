import { useEffect, useState } from "react";
import type { NewsArticle } from "../../news.types";

const FALLBACK_IMAGES: Record<string, string[]> = {
  "Artificial Intelligence": ["ai-1.webp", "ai-2.webp", "ai-3.webp", "ai-4.webp", "ai-5.webp"],
  "Semiconductors & Chips": ["hardware-1.webp", "hardware-2.webp", "hardware-3.webp", "hardware-4.webp", "hardware-5.webp"],
  "Software & Platforms": ["software-1.webp", "software-2.webp", "software-3.webp", "software-4.webp", "software-5.webp"],
  "Cybersecurity": ["cybersecurity-1.webp", "cybersecurity-2.webp", "cybersecurity-3.webp"],
  "Cloud & Data Centers": ["cloud-1.webp", "cloud-2.webp", "cloud-3.webp"],
  "Gadgets & Consumer Electronics": ["gadgets-1.webp", "gadgets-2.webp", "gadgets-3.webp"],
};

const getFallbackImage = (article: NewsArticle): string => {
  const category = article.category?.trim() || "Technology";
  const title = article.title.toLowerCase();

  if (
    /gpu|graphics|chip|cpu|processor|intel|amd|nvidia|xe3|semiconductor|linux/.test(title)
  ) {
    return "/images/categories/hardware-1.webp";
  }
  if (/vr|headset|headphone|audio|laptop|gaming/.test(title)) {
    return "/images/categories/hardware-7.webp";
  }
  const files = FALLBACK_IMAGES[category] ?? FALLBACK_IMAGES["Artificial Intelligence"];
  let hash = 0;
  for (const character of `${article.id}-${article.title}`) {
    hash = ((hash << 5) - hash) + character.charCodeAt(0);
  }
  return `/images/categories/${files[Math.abs(hash) % files.length]}`;
};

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
