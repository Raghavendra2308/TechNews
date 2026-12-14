import Parser from 'rss-parser';
import type { Article } from '../types/article.types';
import { newsSources } from '../config/newsSources';
import { categorizeNews } from './newsCategory.service';
import { persistRssArticles } from './rssIngestion.service';

const parser = new Parser({
  timeout: 15_000,
  headers: {
    'User-Agent': 'Mozilla/5.0 (compatible; TechFeed RSS reader)',
  },
});

export const fetchConfiguredRssSource = async (
  sourceName: string,
): Promise<Article[]> => {
  const source = newsSources.find(({ name }) => name === sourceName);

  if (!source) {
    throw new Error(`RSS source "${sourceName}" is not configured`);
  }

  try {
    const feed = await parser.parseURL(source.feedUrl);
    const articles: Article[] = feed.items.map((item) => {
      const title = item.title ?? 'Untitled';
      const description =
        item.contentSnippet ??
        item.summary ??
        item.content ??
        'No description available';
      const publishedAt = item.isoDate ?? item.pubDate;

      return {
        title,
        description,
        url: item.link ?? '',
        image: item.enclosure?.url ?? null,
        publishedAt: publishedAt ? new Date(publishedAt) : new Date(),
        sourceName,
        categories: item.categories ?? [],
        category: categorizeNews(title, description),
      };
    });

    const retentionCutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const retainedArticles = articles.filter(
      ({ publishedAt }) => publishedAt.getTime() >= retentionCutoff,
    );

    await persistRssArticles(
      sourceName,
      feed.items.length,
      retainedArticles,
    );
    return retainedArticles;
  } catch (error) {
    console.error(`${sourceName} RSS fetching failed`, error);
    throw error;
  }
};
