export interface Article {
  title: string;
  description: string | null;
  url: string;
  normalizedUrl: string | null;
  titleHash: string;
  image: string | null;
  publishedAt: Date;
  sourceName: string;
  categories: string[];
  category: string;
}