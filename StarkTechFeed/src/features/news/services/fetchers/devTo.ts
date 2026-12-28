import { fetchJsonWithRetry } from './http'
import type { RawArticleInput } from '../sourceFetchers'

interface DevToArticle {
  title?: string | null
  description?: string | null
  url?: string | null
  cover_image?: string | null
  social_image?: string | null
  published_at?: string | null
}

export const fetchDevToArticles = async (
  feedUrl: string,
): Promise<RawArticleInput[]> => {
  const payload = (await fetchJsonWithRetry(feedUrl)) as DevToArticle[]
  if (!Array.isArray(payload)) return []

  return payload.flatMap((article) => {
    const title = article.title?.trim()
    const url = article.url?.trim()
    if (!title || !url) return []
    return [
      {
        title,
        description: article.description?.trim() || null,
        url,
        image:
          article.cover_image?.trim() || article.social_image?.trim() || null,
        publishedAt: article.published_at ?? null,
        sourceName: 'Dev.to',
      },
    ]
  })
}
