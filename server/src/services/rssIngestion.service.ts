import prisma from '../config/prisma';
import type { Article } from '../types/article.types';

export const persistRssArticles = async (
  sourceName: string,
  feedItemCount: number,
  articles: Article[],
): Promise<void> => {
  const source = await prisma.newsSource.findUnique({
    where: { name: sourceName },
  });

  if (!source) {
    throw new Error(`${sourceName} source not found in the database`);
  }

  const validArticles = articles.filter((article) => article.url.trim());
  const result = await prisma.news.createMany({
    data: validArticles.map((article) => ({
      title: article.title,
      description: article.description,
      url: article.url,
      image: article.image,
      publishedAt: article.publishedAt,
      category: article.category,
      sourceId: source.id,
    })),
    skipDuplicates: true,
  });

  const skippedDuplicateCount = validArticles.length - result.count;
  console.log(
    `${sourceName} RSS fetch: feedItems=${feedItemCount}, validArticles=${validArticles.length}, inserted=${result.count}, skippedDuplicates=${skippedDuplicateCount}`,
  );
};
