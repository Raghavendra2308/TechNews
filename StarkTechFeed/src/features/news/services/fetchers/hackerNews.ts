import { fetchJsonWithRetry } from './http'
import type { RawArticleInput } from '../sourceFetchers'
import { toPlainText } from '../../../../shared/utils/text'

interface HackerNewsHit {
  title?: string | null
  story_text?: string | null
  url?: string | null
  story_url?: string | null
  objectID: string | number
  created_at?: string | null
}

export const fetchHackerNewsArticles = async (
  feedUrl: string,
): Promise<RawArticleInput[]> => {
  const payload = (await fetchJsonWithRetry(feedUrl)) as {
    hits?: HackerNewsHit[]
  }
  return (payload.hits ?? []).flatMap((hit) => {
    const title = hit.title ? toPlainText(hit.title) : null
    const url =
      hit.story_url?.trim() || hit.url?.trim() || null
    if (!title || !url) return []
    return [
      {
        title,
        description: hit.story_text?.trim()
          ? toPlainText(hit.story_text)
          : null,
        url,
        image: null,
        publishedAt: hit.created_at ?? null,
        sourceName: 'Hacker News',
      },
    ]
  })
}
