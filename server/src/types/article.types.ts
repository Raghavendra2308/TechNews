export interface Article {
  title: string;
  description: string;
  url: string;
  image: string | null;
  publishedAt: Date;
  sourceName: string;
  categories: string[];
  category: string;
}