import Parser from 'rss-parser';
import type { Article } from '../types/article.types';
import { newsSources } from '../config/newsSources';
import { categorizeNews, isTechRelatedCategory } from './newsCategory.service';
import { persistRssArticles } from './rssIngestion.service';
import { getNewsDateWindow } from './newsSections.service';

type MediaFields = {
  media?: {
    $?: {
      url?: string;
    };
  };
  mediaThumbnail?: {
    $?: {
      url?: string;
    };
  };
};

const parser = new Parser<{}, MediaFields>({
  timeout: 15_000,
  headers: {
    'User-Agent': 'Mozilla/5.0 (compatible; TechFeed RSS reader)',
  },
  customFields: {
    item: [
      ['media:content', 'media'],
      ['media:thumbnail', 'mediaThumbnail'],
    ],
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
      const dateValue = item.isoDate ?? item.pubDate;
      const parsedDate = dateValue ? new Date(dateValue) : new Date();

      if (Number.isNaN(parsedDate.getTime())) {
        throw new Error(
          `${sourceName} returned an invalid publication date for "${title}"`,
        );
      }

      return {
        title,
        description,
        url: item.link ?? '',
        image:
          item.mediaThumbnail?.$?.url ??
          item.media?.$?.url ??
          item.enclosure?.url ??
          null,
        publishedAt: parsedDate,
        sourceName,
        categories: item.categories ?? [],
        category: categorizeNews(title, description),
      };
    });

    const dateWindow = getNewsDateWindow();
    const retainedArticles = articles.filter(
      ({ publishedAt, category }) =>
        publishedAt.getTime() >= dateWindow.recentStart.getTime() &&
        publishedAt.getTime() <= dateWindow.now.getTime() &&
        isTechRelatedCategory(category),
    );
    console.info(
      `${sourceName} RSS filtering: retained=${retainedArticles.length}, excluded=${articles.length - retainedArticles.length}, windowStart=${dateWindow.recentStart.toISOString()}, windowEnd=${dateWindow.now.toISOString()}.`,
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
