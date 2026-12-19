import type { NewsArticle } from "../../news.types";

const categoryFiles = (prefix: string): string[] =>
  [1, 2, 3].map((number) => `${prefix}-${number}.webp`);

export const FALLBACK_IMAGES: Record<string, string[]> = {
  "Artificial Intelligence": categoryFiles("ai"),
  "Semiconductors & Chips": categoryFiles("hardware"),
  "Software & Platforms": categoryFiles("software"),
  "Gadgets & Cybersecurity": categoryFiles("cybersecurity"),
  "Cloud & Data Centers": categoryFiles("cloud"),
  "Gadgets & Consumer Electronics": categoryFiles("gadgets"),
  "Tech Business & Industry": categoryFiles("startups"),
  "Robotics & Automation": categoryFiles("robotics"),
  "Space Technology": categoryFiles("space"),
  "Electric Vehicles & Automotive Tech": categoryFiles("ev"),
  "Telecommunications & Networks": categoryFiles("telecom"),
  "Fintech & Digital Payments": categoryFiles("fintech"),
  "Biotechnology & Health Tech": categoryFiles("health"),
  Blockchain: categoryFiles("blockchain"),
  "Mobile App Development": categoryFiles("mobile"),
  "Internet of Things": categoryFiles("iot"),
  "Data Engineering & Analytics": categoryFiles("data"),
  "Emerging Technology & Research": categoryFiles("emerging"),
  "Technology Policy & Regulations": categoryFiles("policy"),
};

export const getFallbackImage = (
  article: Pick<NewsArticle, "id" | "title" | "category">,
): string => {
  const category = article.category?.trim() || "Technology";
  const title = article.title.toLowerCase();

  if (
    /gpu|graphics|chip|cpu|processor|intel|amd|nvidia|xe3|semiconductor|linux/.test(
      title,
    )
  ) {
    return "/images/categories/hardware-1.webp";
  }
  if (/vr|headset|headphone|audio|laptop|gaming/.test(title)) {
    return "/images/categories/hardware-7.webp";
  }
  const files =
    FALLBACK_IMAGES[category] ?? FALLBACK_IMAGES["Artificial Intelligence"];
  let hash = 0;
  for (const character of `${article.id}-${article.title}`) {
    hash = (hash << 5) - hash + character.charCodeAt(0);
  }
  return `/images/categories/${files[Math.abs(hash) % files.length]}`;
};
