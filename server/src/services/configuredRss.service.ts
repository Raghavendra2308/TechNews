import Parser from 'rss-parser';
import type { Article } from '../types/article.types';
import { newsSources } from '../config/newsSources';
import { persistRssArticles } from './rssIngestion.service';
import { env } from '../config';
import { selectRssImage } from './imageSelection.service';

type MediaFields = {
  media?: {
    $?: {
      url?: string;
      type?: string;
    };
  };
  mediaThumbnail?: {
    $?: {
      url?: string;
      type?: string;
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

const delay = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

const cleanDescription = (value: string | null | undefined): string | null => {
  const cleaned = value
    ?.replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&#x27;|&#8217;|&#8216;/gi, "'")
    .replace(/&#x2F;|&#47;/gi, "/")
    .replace(/&#x26;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned && !/^no description available$/i.test(cleaned)
    ? cleaned
    : null;
};

const getInlineArticleImage = (
  sourceName: string,
  ...contents: Array<string | null | undefined>
): string | null => {
  const source = newsSources.find(({ name }) => name === sourceName);
  if (!source) return null;

  for (const content of contents) {
    const imageMatch = content?.match(
      /<img\b[^>]*?\b(?:src|data-src)=["']([^"']+)["']/i,
    );
    const imageUrl = imageMatch?.[1]?.trim();
    if (!imageUrl) continue;

    try {
      return new URL(imageUrl, source.websiteUrl).toString();
    } catch {
      continue;
    }
  }
  return null;
};

const parseWithRetry = async (
  sourceName: string,
  feedUrl: string,
): Promise<Awaited<ReturnType<typeof parser.parseURL>>> => {
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await parser.parseURL(feedUrl);
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      const shouldRetry =
        status === 429 ||
        (typeof status === "number" && status >= 500) ||
        (error as { code?: string }).code === "ETIMEDOUT" ||
        (error as { code?: string }).code === "ECONNABORTED" ||
        (error as { code?: string }).code === "ECONNRESET";
      if (!shouldRetry || attempt === 3) throw error;
      console.warn(
        `${sourceName} RSS request failed (attempt ${attempt}/3); retrying.`,
      );
      await delay(500 * 2 ** (attempt - 1));
    }
  }
  throw new Error(`Failed to parse ${sourceName} RSS feed`);
};

export const fetchConfiguredRssSource = async (
  sourceName: string,
): Promise<Article[]> => {
  const source = newsSources.find(({ name }) => name === sourceName);

  if (!source) {
    throw new Error(`RSS source "${sourceName}" is not configured`);
  }

  try {
    const feed = await parseWithRetry(sourceName, source.feedUrl);
    const articles: Article[] = feed.items.flatMap((item) => {
      const title = item.title ?? 'Untitled';
      const dateValue = item.isoDate ?? item.pubDate;
      if (!dateValue) {
        console.warn(`${sourceName} RSS item missing publication date; skipping "${title}".`);
        return [];
      }
      const parsedDate = new Date(dateValue);
      if (Number.isNaN(parsedDate.getTime())) {
        console.warn(`${sourceName} RSS item has invalid publication date "${dateValue}"; skipping "${title}".`);
        return [];
      }

      const description = cleanDescription(
        item.content ??
        item.summary ??
        item.contentSnippet ??
        null,
      );
      const inlineImage = getInlineArticleImage(
        sourceName,
        item.content,
        item.summary,
      );

      return [{
        title,
        description,
        url: item.link ?? '',
        normalizedUrl: null,
        titleHash: "",
        image: selectRssImage(
          {
            url: item.media?.$?.url,
            type: item.media?.$?.type,
          },
          {
            url: inlineImage,
          },
          {
            url: item.mediaThumbnail?.$?.url,
            type: item.mediaThumbnail?.$?.type,
          },
          {
            url: item.enclosure?.url,
            type: item.enclosure?.type,
          },
        ),
        publishedAt: parsedDate,
        sourceName,
        categories: item.categories ?? [],
        category: "",
      }];
    });
    const cutoff = new Date(
      Date.now() - env.newsRetentionDays * 24 * 60 * 60 * 1000,
    );
    const now = new Date();
    const retainedArticles = articles.filter(
      ({ publishedAt }) =>
        publishedAt.getTime() >= cutoff.getTime() &&
        publishedAt.getTime() <= now.getTime(),
    );
    console.info(
      `${sourceName} RSS filtering: retained=${retainedArticles.length}, excluded=${articles.length - retainedArticles.length}, cutoff=${cutoff.toISOString()}, now=${now.toISOString()}.`,
    );

    const acceptedArticles = await persistRssArticles(
      sourceName,
      feed.items.length,
      retainedArticles,
    );
    return acceptedArticles;
  } catch (error) {
    console.error(`${sourceName} RSS fetching failed`, error);
    throw error;
  }
};
