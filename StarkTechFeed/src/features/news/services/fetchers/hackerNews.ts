import { fetchJsonWithRetry } from './http'
import type { RawArticleInput } from '../sourceFetchers'

interface HackerNewsHit {
  title?: string | null
  story_text?: string | null
  url?: string | null
  story_url?: string | null
  objectID: string | number
  created_at?: string | null
}

const stripTags = (value: string): string =>
  value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim()

export const fetchHackerNewsArticles = async (
  feedUrl: string,
): Promise<RawArticleInput[]> => {
  const payload = (await fetchJsonWithRetry(feedUrl)) as {
    hits?: HackerNewsHit[]
  }
  return (payload.hits ?? []).flatMap((hit) => {
    const title = hit.title?.trim()
    const url =
      hit.story_url?.trim() || hit.url?.trim() || null
    if (!title || !url) return []
    return [
      {
        title,
        description: hit.story_text?.trim()
          ? stripTags(hit.story_text)
          : null,
        url,
        image: null,
        publishedAt: hit.created_at ?? null,
        sourceName: 'Hacker News',
      },
    ]
  })
}
