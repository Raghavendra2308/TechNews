import { fetchJsonWithRetry } from './http'
import type { RawArticleInput } from '../sourceFetchers'

interface GithubRelease {
  name?: string | null
  tag_name?: string | null
  html_url?: string | null
  body?: string | null
  published_at?: string | null
  prerelease?: boolean
  draft?: boolean
}

const toPlainText = (value: string): string =>
  value
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[#*_>`]/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 600)

export const fetchGithubReleaseArticles = async (
  feedUrl: string,
  githubRepo: string,
): Promise<RawArticleInput[]> => {
  const payload = (await fetchJsonWithRetry(feedUrl)) as GithubRelease[]
  if (!Array.isArray(payload)) return []

  const repoName = githubRepo.split('/')[1] ?? githubRepo
  return payload.flatMap((release) => {
    const url = release.html_url?.trim()
    const tagName = release.tag_name?.trim()
    if (!url || !tagName || release.prerelease || release.draft) return []
    const title =
      release.name?.trim() || `${repoName} ${tagName} released`
    return [
      {
        title,
        description: release.body?.trim()
          ? toPlainText(release.body) || null
          : null,
        url,
        image: null,
        publishedAt: release.published_at ?? null,
        sourceName: `${repoName} Releases`,
      },
    ]
  })
}
