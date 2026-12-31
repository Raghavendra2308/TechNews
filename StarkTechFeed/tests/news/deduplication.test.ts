import { describe, expect, it } from 'vitest'
import {
  deduplicateNewsEvents,
  groupNewsEventsWithMembers,
  paginateNewsArticles,
  rankNewsEventsByRecencyAndCoverage,
} from '../../src/features/news/utils/deduplication'
import type { NewsArticleCandidate } from '../../src/features/news/utils/deduplication'

const article = (
  id: number,
  title: string,
  sourceName: string,
  publishedAt: Date,
  url = `https://example.com/story-${id}`,
  description: string | null = null,
): NewsArticleCandidate => ({
  id,
  title,
  description,
  url,
  image: null,
  publishedAt,
  sourceName,
})

describe('news event deduplication', () => {
  it('keeps only one representative per duplicate cluster', () => {
    const now = new Date('2026-01-02T10:00:00Z')
    const articles = [
      article(1, 'OpenAI announces new reasoning model', 'Dev.to', now),
      article(2, 'OpenAI Announces New Reasoning Model', 'Hacker News', now),
      article(3, 'Totally unrelated Kubernetes outage postmortem', 'Spring', now),
    ]
    const unique = deduplicateNewsEvents(articles)
    expect(unique).toHaveLength(2)
    expect(
      unique.some(({ title }) =>
        title.toLowerCase().includes('kubernetes'),
      ),
    ).toBe(true)
  })

  it('groups exact URL matches regardless of title', () => {
    const now = new Date('2026-01-02T10:00:00Z')
    const groups = groupNewsEventsWithMembers([
      article(1, 'First headline', 'Dev.to', now, 'https://example.com/same'),
      article(2, 'Second headline', 'Hacker News', now, 'https://example.com/same?utm_source=x'),
    ])
    expect(groups).toHaveLength(1)
    expect(groups[0].sourceCoverage).toBe(2)
  })

  it('keeps distinct model identifiers apart', () => {
    const now = new Date('2026-01-02T10:00:00Z')
    const unique = deduplicateNewsEvents([
      article(1, 'TypeScript 5.9 released with new compiler flags', 'Dev.to', now),
      article(2, 'TypeScript 6.1 released with new compiler flags', 'Hacker News', now),
    ])
    expect(unique).toHaveLength(2)
  })

  it('groups differently worded reports of the same privacy test', () => {
    const groups = groupNewsEventsWithMembers([
      article(
        1,
        'Claude Desktop privacy backlash tests Anthropic’s safety pitch',
        'CNBC Technology',
        new Date('2026-12-30T10:00:00Z'),
        'https://www.cnbc.com/2026/12/30/anthropic-claude-privacy-backlash.html',
        "Anthropic's undisclosed Claude Desktop test collected device data, prompting some users to question what else the app could access.",
      ),
      article(
        2,
        'Anthropic ends Claude data collection test from desktops after privacy backlash',
        'CNBC Technology',
        new Date('2026-12-30T04:00:00Z'),
        'https://www.cnbc.com/2026/12/29/anthropic-claude-desktop-fraud-test-privacy-backlash.html',
        'Anthropic ended a Claude Desktop fraud test that collected device data from less than 10% of users on eligible plans, the company said.',
      ),
    ])

    expect(groups).toHaveLength(1)
    expect(groups[0].members).toHaveLength(2)
  })

  it('ranks trending by recency and coverage', () => {
    const now = new Date('2026-01-02T12:00:00Z')
    const groups = groupNewsEventsWithMembers([
      article(1, 'Shared outage story', 'Dev.to', now),
      article(2, 'Shared outage story', 'Hacker News', now),
      article(3, 'Solo older story', 'Spring', new Date(now.getTime() - 6 * 3_600_000)),
    ])
    const ranked = rankNewsEventsByRecencyAndCoverage(groups, now, 5)
    expect(ranked).toHaveLength(2)
    expect(ranked[0].sourceCoverage).toBe(2)
  })

  it('paginates unique articles', () => {
    const { items, pagination } = paginateNewsArticles([1, 2, 3], 2, 2)
    expect(items).toEqual([3])
    expect(pagination.hasNextPage).toBe(false)
    expect(pagination.hasPreviousPage).toBe(true)
    expect(pagination.totalPages).toBe(2)
  })
})
