import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LiveTicker } from '../../src/features/news/components/LiveTicker'
import { buildNewsDashboardSnapshot } from '../../src/features/news/hooks/useNewsDashboard'
import { mergeNewsArticlesByUrl } from '../../src/features/news/repositories/newsRepository'
import type { NewsArticle } from '../../src/features/news/types'

const workerCategories = [
  'AI',
  'Space',
  'Cybersecurity',
  'Hardware & Chips',
  'Cloud & Infra',
  'Mobile & Gadgets',
  'Developer',
  'Business & Policy',
  'Startups',
  'India Tech',
  'Tech Business',
  'Enterprise',
  'Global Tech',
  'Tech',
]

const makeArticles = (now: Date): NewsArticle[] =>
  Array.from({ length: 54 }, (_, index) => ({
    id: `worker-${index}`,
    category: workerCategories[index % workerCategories.length] ?? null,
    title: `Distinct technology headline ${index}`,
    description: `Software and technology report number ${index}.`,
    sourceName: `Source ${index % 4}`,
    url: `https://example.com/news/${index}`,
    image: null,
    publishedAt: new Date(now.getTime() - index * 60 * 60 * 1_000).toISOString(),
  }))

describe('dashboard news display', () => {
  it('keeps every recent Worker article and category available to the dashboard', () => {
    const now = new Date('2026-12-31T12:00:00.000Z')
    const articles = makeArticles(now)
    articles.push(
      {
        ...articles[0]!,
        id: 'expired',
        title: 'Expired article',
        publishedAt: '2026-12-28T11:59:59.999Z',
      },
      {
        ...articles[0]!,
        id: 'future',
        title: 'Future article',
        publishedAt: '2026-12-31T12:00:00.001Z',
      },
    )

    const snapshot = buildNewsDashboardSnapshot(
      articles,
      { page: 1 },
      now,
    )

    expect(snapshot.allRecentArticles).toHaveLength(54)
    expect(snapshot.facets.categories).toEqual([...workerCategories].sort())

    const cloudFiltered = buildNewsDashboardSnapshot(
      articles,
      { page: 1, category: 'Cloud & Infra' },
      now,
    )
    expect(cloudFiltered.allRecentArticles.length).toBeGreaterThan(0)
    expect(
      cloudFiltered.allRecentArticles.every(
        (article) => article.category === 'Cloud & Infra',
      ),
    ).toBe(true)
  })

  it('renders all recent articles in the ticker rather than truncating the list', () => {
    const now = new Date('2026-12-31T12:00:00.000Z')
    const articles = makeArticles(now)
    const markup = renderToStaticMarkup(
      createElement(LiveTicker, { articles }),
    )

    for (const article of articles) {
      expect(markup).toContain(article.title)
    }
  })

  it('merges Firestore news with Worker articles and deduplicates normalized URLs', () => {
    const now = new Date('2026-12-31T12:00:00.000Z')
    const workerArticles = makeArticles(now)
    const firestoreArticle: NewsArticle = {
      ...workerArticles[0]!,
      id: 'firestore:admin-article',
      title: 'Admin-authored title',
      sourceName: 'Admin',
      url: 'https://WWW.example.com/news/0/?utm_source=admin',
    }
    const uniqueFirestoreArticle: NewsArticle = {
      ...firestoreArticle,
      id: 'firestore:unique-article',
      title: 'A separate admin article',
      url: 'https://example.com/admin-only-story',
    }

    const merged = mergeNewsArticlesByUrl(
      [firestoreArticle, uniqueFirestoreArticle],
      workerArticles,
    )

    expect(merged).toHaveLength(workerArticles.length + 1)
    expect(merged[0]?.title).toBe('Admin-authored title')
    expect(merged.some(({ id }) => id === workerArticles[0]?.id)).toBe(false)
    expect(merged.some(({ id }) => id === 'firestore:unique-article')).toBe(true)
  })

})
