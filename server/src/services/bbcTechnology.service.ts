import Parser from 'rss-parser';
import type { Article } from '../types/article.types';
import { categorizeNews } from './newsCategory.service';
import { persistRssArticles } from './rssIngestion.service';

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

const RSS_URL = 'https://feeds.bbci.co.uk/news/technology/rss.xml';
const SOURCE_NAME = 'BBC Technology';

export const fetchBbcTechnologyNews = async (): Promise<Article[]> => {
  try {
    const feed = await parser.parseURL(RSS_URL);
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
        image:
          item.mediaThumbnail?.$?.url ??
          item.media?.$?.url ??
          item.enclosure?.url ??
          null,
        publishedAt: publishedAt ? new Date(publishedAt) : new Date(),
        sourceName: SOURCE_NAME,
        categories: item.categories ?? [],
        category: categorizeNews(title, description),
      };
    });

    await persistRssArticles(SOURCE_NAME, feed.items.length, articles);
    return articles;
  } catch (error) {
    console.error('BBC Technology RSS fetching failed', error);
    throw error;
  }
};
