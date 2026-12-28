import type { NewsSourceConfig } from '../../../shared/constants/newsSources'
import { fetchDevToArticles } from './fetchers/devTo'
import { fetchGithubReleaseArticles } from './fetchers/githubReleases'
import { fetchHackerNewsArticles } from './fetchers/hackerNews'
import { fetchRssArticles } from './fetchers/rssFeed'

export interface RawArticleInput {
  title: string
  description: string | null
  url: string
  image: string | null
  publishedAt: string | null
  sourceName: string
}

export type SourceFetcher = () => Promise<RawArticleInput[]>

export const createSourceFetcher = (
  source: NewsSourceConfig,
): SourceFetcher => {
  switch (source.sourceType) {
    case 'API':
      return source.name === 'Hacker News'
        ? () => fetchHackerNewsArticles(source.feedUrl)
        : () => fetchDevToArticles(source.feedUrl)
    case 'GITHUB_RELEASES':
      return () =>
        fetchGithubReleaseArticles(
          source.feedUrl,
          source.githubRepo ?? source.name,
        )
    default:
      return () => fetchRssArticles(source.feedUrl, source.name)
  }
}

export const createSourceFetchers = (
  sources: readonly NewsSourceConfig[],
): Array<{ source: NewsSourceConfig; fetcher: SourceFetcher }> =>
  sources.map((source) => ({
    source,
    fetcher: createSourceFetcher(source),
  }))
