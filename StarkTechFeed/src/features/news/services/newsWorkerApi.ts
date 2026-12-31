import { z } from 'zod'
import { NEWS_RETENTION_MS } from '../../../shared/constants/appConfig'
import type { NewsArticle } from '../types'

const NEWS_WORKER_API_URL =
  'https://starktechfeed-worker.ragavendrra9.workers.dev'

const workerArticleSchema = z.object({
  id: z.union([z.string().trim().min(1), z.number().finite()]),
  category: z.string().nullable().optional(),
  title: z.string().trim().min(1),
  description: z.string().nullable().optional(),
  source: z.string().trim().min(1),
  url: z.string().trim().url().refine((value) => {
    const protocol = new URL(value).protocol
    return protocol === 'http:' || protocol === 'https:'
  }),
  image: z.string().nullable().optional(),
  publishedAt: z.string().trim().min(1).refine(
    (value) => Number.isFinite(Date.parse(value)),
    'Expected a valid publication date',
  ),
}).passthrough()

const workerResponseSchema = z.object({
  articles: z.array(workerArticleSchema),
}).passthrough()

export const parseWorkerNewsResponse = (payload: unknown): NewsArticle[] => {
  const parsed = workerResponseSchema.safeParse(payload)
  if (!parsed.success) {
    throw new Error(
      `News worker returned an invalid response: ${parsed.error.issues[0]?.message ?? 'unknown schema error'}`,
    )
  }

  const now = Date.now()
  const cutoff = now - NEWS_RETENTION_MS
  return parsed.data.articles
    .map((article) => ({
      id: article.id,
      category: article.category?.trim() || null,
      title: article.title,
      description: article.description?.trim() || null,
      sourceName: article.source,
      url: article.url,
      image: article.image?.trim() || null,
      publishedAt: article.publishedAt,
    }))
    .filter((article) => {
      const publishedAt = Date.parse(article.publishedAt)
      return publishedAt >= cutoff && publishedAt <= now
    })
}

export const fetchWorkerNewsArticles = async (): Promise<NewsArticle[]> => {
  let response: Response
  try {
    response = await fetch(NEWS_WORKER_API_URL, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    })
  } catch (error) {
    throw new Error(
      `Could not connect to the news worker: ${error instanceof Error ? error.message : 'network request failed'}`,
      { cause: error },
    )
  }

  if (!response.ok) {
    throw new Error(
      `News worker request failed with HTTP ${response.status} ${response.statusText}`.trim(),
    )
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch (error) {
    throw new Error('News worker returned invalid JSON.', { cause: error })
  }

  return parseWorkerNewsResponse(payload)
}
