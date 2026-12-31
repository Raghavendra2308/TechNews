import { describe, expect, it } from 'vitest'
import {
  getNewsDateWindow,
  selectNewsSections,
} from '../../src/features/news/utils/sections'
import type { NewsArticleCandidate } from '../../src/features/news/utils/deduplication'

const article = (
  id: number,
  title: string,
  publishedAt: Date,
  sourceName: string,
  description: string | null = 'Detailed technology coverage of the announcement.',
): NewsArticleCandidate => ({
  id,
  title,
  description,
  url: `https://example.com/story-${id}`,
  image: null,
  publishedAt,
  sourceName,
})

describe('dashboard sections', () => {
  it('keeps the retention window inside three local days', () => {
    const window = getNewsDateWindow(new Date('2026-01-02T15:00:00'))
    const days =
      (window.now.getTime() - window.recentStart.getTime()) / 86_400_000
    expect(days).toBeGreaterThanOrEqual(3)
    expect(days).toBeLessThan(4)
    expect(window.todayStart.getHours()).toBe(0)
  })

  it('selects featured, latest and trending sections', () => {
    const now = new Date('2026-01-02T15:00:00')
    const today = new Date('2026-01-02T09:00:00')
    const yesterday = new Date('2026-01-01T09:00:00')
    const sections = selectNewsSections(
      [
        article(1, 'AI model launch', today, 'Dev.to'),
        article(2, 'AI Model Launch', today, 'Hacker News'),
        article(3, 'Kubernetes release notes', yesterday, 'Spring'),
        article(4, 'Local bakery wins award', yesterday, 'Dev.to'),
      ],
      getNewsDateWindow(now),
    )

    expect(sections.featuredArticles[0]?.title.toLowerCase()).toContain('ai model')
    expect(sections.latestArticles).toHaveLength(1)
    expect(sections.latestArticles[0]?.publishedAt.getTime()).toBe(
      today.getTime(),
    )
    expect(sections.trending).toHaveLength(1)
    expect(sections.trending[0]?.sourceCoverage).toBe(2)
  })

  it('only features articles that have a source description', () => {
    const now = new Date('2026-01-02T15:00:00')
    const sections = selectNewsSections(
      [
        article(
          1,
          'AI model launch',
          new Date('2026-01-02T09:00:00'),
          'Dev.to',
          'The company announced a new AI model with expanded capabilities.',
        ),
        article(
          2,
          'AI research update',
          new Date('2026-01-02T10:00:00'),
          'Hacker News',
          null,
        ),
      ],
      getNewsDateWindow(now),
    )

    expect(sections.featuredArticles.map(({ id }) => id)).toEqual([1])
  })

  it('uses the Worker category as a technology signal when the text lacks keywords', () => {
    const now = new Date('2026-01-02T15:00:00')
    const workerArticle = {
      ...article(
        1,
        'Australian supermarket giant Woolworths says cyber-attack cost it $647m',
        new Date('2026-01-02T10:00:00'),
        'BBC Technology',
        'The retailer shut down its website after hackers gained access to its systems.',
      ),
      category: 'Cybersecurity',
    }

    const sections = selectNewsSections(
      [workerArticle],
      getNewsDateWindow(now),
    )

    expect(sections.featuredArticles.map(({ id }) => id)).toEqual([1])
  })
})
