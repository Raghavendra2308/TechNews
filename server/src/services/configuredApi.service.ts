import axios from "axios";
import { env } from "../config";
import { newsSources } from "../config/newsSources";
import type { Article } from "../types/article.types";
import { persistRssArticles } from "./rssIngestion.service";
import { titlesMatchSufficiently } from "./articleContentValidation.service";

interface HackerNewsHit {
  title?: string | null;
  story_text?: string | null;
  url?: string | null;
  story_url?: string | null;
  objectID: string;
  created_at: string;
  _tags?: string[];
}

interface HackerNewsResponse {
  hits: HackerNewsHit[];
}

interface HackerNewsItem {
  text?: string | null;
  url?: string | null;
}

const cleanDescription = (value: string | null | undefined): string | null => {
  const cleaned = value
    ?.replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned || /^no description available$/i.test(cleaned)) return null;
  return cleaned;
};

export const getValidatedExternalDescription = (
  articleTitle: string,
  html: string,
): string | null => {
  const titleMatch =
    html.match(
      /<meta[^>]+(?:property|name)=["']og:title["'][^>]+content=["']([^"']+)["'][^>]*>/i,
    ) ??
    html.match(
      /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:title["'][^>]*>/i,
    ) ??
    html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const pageTitle = cleanDescription(titleMatch?.[1]);
  if (
    !pageTitle ||
    !titlesMatchSufficiently(articleTitle, pageTitle)
  ) {
    return null;
  }

  const metaPatterns = [
    /<meta[^>]+(?:property|name)=["'](?:og:description|twitter:description|description)["'][^>]+content=["']([^"']+)["'][^>]*>/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:description|twitter:description|description)["'][^>]*>/i,
  ];
  for (const pattern of metaPatterns) {
    const match = html.match(pattern);
    if (match?.[1]) return cleanDescription(match[1]);
  }
  return null;
};

const getValidatedExternalImage = (
  articleTitle: string,
  html: string,
  articleUrl: string,
): string | null => {
  const titleMatch =
    html.match(
      /<meta[^>]+(?:property|name)=["']og:title["'][^>]+content=["']([^"']+)["'][^>]*>/i,
    ) ??
    html.match(
      /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:title["'][^>]*>/i,
    ) ??
    html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const pageTitle = cleanDescription(titleMatch?.[1]);
  if (!pageTitle || !titlesMatchSufficiently(articleTitle, pageTitle)) {
    return null;
  }

  const imageMatch =
    html.match(
      /<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]+content=["']([^"']+)["'][^>]*>/i,
    ) ??
    html.match(
      /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]*>/i,
    );
  if (!imageMatch?.[1]) return null;

  try {
    const imageUrl = new URL(imageMatch[1].replace(/&amp;/gi, "&"), articleUrl);
    return imageUrl.protocol === "http:" || imageUrl.protocol === "https:"
      ? imageUrl.toString()
      : null;
  } catch {
    return null;
  }
};

interface ExternalArticleMetadata {
  description: string | null;
  image: string | null;
}

const fetchExternalMetadata = async (
  articleUrl: string | null | undefined,
  articleTitle: string,
): Promise<ExternalArticleMetadata> => {
  if (!articleUrl) return { description: null, image: null };
  try {
    const response = await axios.get<string>(articleUrl, {
      timeout: 7_000,
      maxContentLength: 1_000_000,
      headers: { "User-Agent": "TechFeed/1.0" },
    });
    const html = typeof response.data === "string" ? response.data : "";
    return {
      description: getValidatedExternalDescription(articleTitle, html),
      image: getValidatedExternalImage(articleTitle, html, articleUrl),
    };
  } catch {
    return { description: null, image: null };
  }
};

const delay = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

export const fetchConfiguredApiSource = async (
  sourceName: string,
): Promise<Article[]> => {
  const source = newsSources.find(({ name }) => name === sourceName);
  if (!source) {
    throw new Error(`API source "${sourceName}" is not configured`);
  }

  let response!: { data: HackerNewsResponse };
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      response = await axios.get<HackerNewsResponse>(source.feedUrl, {
        timeout: 15_000,
        headers: { "User-Agent": "TechFeed/1.0" },
      });
      break;
    } catch (error) {
      const status = axios.isAxiosError(error)
        ? error.response?.status
        : undefined;
      const shouldRetry =
        status === 429 ||
        (typeof status === "number" && status >= 500) ||
        (axios.isAxiosError(error) &&
          (error.code === "ETIMEDOUT" ||
            error.code === "ECONNABORTED" ||
            error.code === "ECONNRESET"));
      if (!shouldRetry || attempt === 3) throw error;
      await delay(500 * 2 ** (attempt - 1));
    }
  }

  const now = new Date();
  const cutoff = new Date(
    now.getTime() - env.newsRetentionDays * 24 * 60 * 60 * 1000,
  );
  const articleItems = await Promise.all(
    response.data.hits.slice(0, 30).map(async (hit) => {
      let description = cleanDescription(hit.story_text);
      let externalUrl = hit.story_url?.trim() || hit.url?.trim() || null;
      if (!description) {
        try {
          const itemResponse = await axios.get<HackerNewsItem>(
            `https://hacker-news.firebaseio.com/v0/item/${hit.objectID}.json`,
            { timeout: 5_000, headers: { "User-Agent": "TechFeed/1.0" } },
          );
          description = cleanDescription(itemResponse.data.text);
          externalUrl = externalUrl || itemResponse.data.url?.trim() || null;
        } catch {
          description = null;
        }
      }
      let externalImage: string | null = null;
      if (!description) {
        const metadata = await fetchExternalMetadata(
          externalUrl,
          hit.title?.trim() || "Untitled",
        );
        description = metadata.description;
        externalImage = metadata.image;
      }
      return { hit, description, externalUrl, externalImage };
    }),
  );

  const enrichedById = new Map(
    articleItems.map(({ hit, description, externalUrl, externalImage }) => [
      hit.objectID,
      {
        description,
        image: externalImage,
        externalUrl,
      },
    ]),
  );
  const externalUrlsById = new Map(
    articleItems.map(({ hit, externalUrl }) => [
      hit.objectID,
      externalUrl ||
        hit.story_url?.trim() ||
        hit.url?.trim() ||
        null,
    ]),
  );
  const seenTitles = new Set<string>();
  const articles: Article[] = response.data.hits
    .map((hit) => ({
      title: hit.title?.trim() || "Untitled",
      description:
        enrichedById.get(hit.objectID)?.description ??
        cleanDescription(hit.story_text),
      url:
        externalUrlsById.get(hit.objectID) ||
        `https://news.ycombinator.com/item?id=${hit.objectID}`,
      normalizedUrl: null,
      titleHash: "",
      image: enrichedById.get(hit.objectID)?.image ?? null,
      publishedAt: new Date(hit.created_at),
      sourceName,
      categories: hit._tags ?? [],
      category: "",
    }))
    .filter((article) => {
      if (
        !Number.isFinite(article.publishedAt.getTime()) ||
        article.publishedAt < cutoff ||
        article.publishedAt > now
      ) {
        return false;
      }
      const titleKey = article.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
      if (!titleKey) return true;
      if (seenTitles.has(titleKey)) return false;
      seenTitles.add(titleKey);
      return true;
    });

  return persistRssArticles(sourceName, response.data.hits.length, articles);
};
