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

const RSS_URL = 'https://www.theregister.com/headlines.atom';
const SOURCE_NAME = 'The Register';
const MAX_FETCH_ATTEMPTS = 3;
const RETRY_DELAY_MS = 1_000;

const parseFeedWithRetry = async () => {
  for (let attempt = 1; attempt <= MAX_FETCH_ATTEMPTS; attempt += 1) {
    try {
      return await parser.parseURL(RSS_URL);
    } catch (error) {
      console.error(
        `The Register RSS request failed (attempt ${attempt}/${MAX_FETCH_ATTEMPTS})`,
        error,
      );

      if (attempt === MAX_FETCH_ATTEMPTS) {
        throw error;
      }

      await new Promise((resolve) =>
        setTimeout(resolve, RETRY_DELAY_MS * attempt),
      );
    }
  }

  throw new Error('The Register RSS request exhausted its retry attempts');
};

export const fetchTheRegisterNews = async (): Promise<Article[]> => {
  try {
    const feed = await parseFeedWithRetry();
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
    console.error('The Register RSS fetching failed', error);
    throw error;
  }
};
