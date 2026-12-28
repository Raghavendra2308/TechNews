import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createAppDatabase, type AppDatabase } from '../../src/shared/database/db'
import type { NewsSourceConfig } from '../../src/shared/constants/newsSources'
import type { RawArticleInput } from '../../src/features/news/services/sourceFetchers'
import { runNewsIngestion } from '../../src/features/news/services/newsIngestion'
import { listRetainedArticles } from '../../src/features/news/repositories/newsRepository'
import type { NewsArticleRecord } from '../../src/shared/database/schema'

const SOURCE: NewsSourceConfig = {
  name: 'Test Source',
  websiteUrl: 'https://example.com',
  feedUrl: 'https://example.com/feed',
  sourceType: 'RSS',
  browserFetchable: true,
}

const FAILING_SOURCE: NewsSourceConfig = {
  ...SOURCE,
  name: 'Failing Source',
}

const now = new Date('2026-01-02T12:00:00Z')
const recentIso = new Date(now.getTime() - 3_600_000).toISOString()

const raw = (
  overrides: Partial<RawArticleInput>,
): RawArticleInput => ({
  title: 'Default technology story',
  description: 'A detailed description of the software release.',
  url: 'https://example.com/default',
  image: null,
  publishedAt: recentIso,
  sourceName: 'Test Source',
  ...overrides,
})

describe('news ingestion pipeline', () => {
  let database: AppDatabase

  beforeAll(async () => {
    database = createAppDatabase(`test-news-ingestion-${Date.now()}`)
    const staleRecord: NewsArticleRecord = {
      title: 'Stale stored article',
      description: null,
      url: 'https://example.com/stale',
      normalizedUrl: 'https://example.com/stale',
      titleHash: 'stale-hash',
      image: null,
      publishedAt: new Date(now.getTime() - 120 * 3_600_000).toISOString(),
      category: 'Software & Platforms',
      sourceName: 'Test Source',
      createdAt: recentIso,
    }
    await database.news.add(staleRecord)
  })

  afterAll(async () => {
    await database.delete()
  })

  it('validates, filters, deduplicates and stores articles per source', async () => {
    const fetcher = async (): Promise<RawArticleInput[]> => [
      raw({}),
      raw({
        url: 'https://example.com/default?utm_source=t',
        title: 'default technology story',
      }),
      raw({
        url: 'https://example.com/old',
        publishedAt: new Date(now.getTime() - 100 * 3_600_000).toISOString(),
      }),
      raw({
        url: 'https://example.com/bakery',
        title: 'Local bakery wins bread award',
        description: 'Fresh bread and pastries downtown.',
      }),
      raw({
        url: 'https://example.com/layoffs',
        title: 'Software company announces layoffs',
        description: 'Workforce reduction across engineering teams.',
      }),
      raw({
        url: 'https://example.com/spanish',
        title: 'la plataforma nueva de la empresa',
        description: 'el anuncio de la empresa para los usuarios',
      }),
      raw({
        url: 'javascript:alert(1)',
        title: 'Suspicious script url story',
      }),
    ]
    const failingFetcher = async (): Promise<RawArticleInput[]> => {
      throw new Error('network unreachable')
    }

    const summary = await runNewsIngestion(database, {
      sources: [SOURCE, FAILING_SOURCE],
      fetchers: new Map([
        [SOURCE.name, fetcher],
        [FAILING_SOURCE.name, failingFetcher],
      ]),
      now,
    })

    expect(summary.insertedTotal).toBe(1)
    expect(summary.outcomes).toHaveLength(2)
    const failing = summary.outcomes.find(
      (outcome) => outcome.source === FAILING_SOURCE.name,
    )
    expect(failing?.success).toBe(false)
    expect(failing?.error).toBe('network unreachable')

    const stored = await listRetainedArticles(
      database,
      new Date(now.getTime() - 72 * 3_600_000).toISOString(),
      new Date(now.getTime() + 6_000_000).toISOString(),
    )
    expect(stored.map((record) => record.title)).toEqual([
      'Default technology story',
    ])

    const runs = await database.sourceRuns.toArray()
    expect(runs.map((run) => run.sourceName).sort()).toEqual([
      'Failing Source',
      'Test Source',
    ])
  })

  it('skips articles that were already stored and prunes stale records', async () => {
    const fetcher = async (): Promise<RawArticleInput[]> => [
      raw({}),
      raw({
        url: 'https://example.com/second',
        title: 'Second unique technology story',
      }),
    ]
    const summary = await runNewsIngestion(database, {
      sources: [SOURCE],
      fetchers: new Map([[SOURCE.name, fetcher]]),
      now,
    })

    expect(summary.insertedTotal).toBe(1)
    expect(summary.remainingAfterCleanup).toBe(2)
    expect(
      await database.news.where('titleHash').equals('stale-hash').count(),
    ).toBe(0)
  })
})
