import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  fetchWorkerNewsArticles,
  parseWorkerNewsResponse,
} from '../../src/features/news/services/newsWorkerApi'

describe('news worker API', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('maps worker article fields to the dashboard model and keeps recent articles', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-31T12:00:00.000Z'))

    const articles = parseWorkerNewsResponse({
      articles: [
        {
          id: 'recent-article',
          category: ' AI ',
          title: 'Recent article',
          description: ' Description ',
          source: 'Example News',
          url: 'https://example.com/news/recent',
          image: ' https://example.com/news/recent.jpg ',
          publishedAt: '2026-12-30T12:00:00.000Z',
        },
        {
          id: 'old-article',
          category: 'AI',
          title: 'Old article',
          source: 'Example News',
          url: 'https://example.com/news/old',
          publishedAt: '2026-12-28T11:59:59.999Z',
        },
        {
          id: 'future-article',
          category: 'AI',
          title: 'Future article',
          source: 'Example News',
          url: 'https://example.com/news/future',
          publishedAt: '2026-12-31T12:00:00.001Z',
        },
      ],
    })

    expect(articles).toEqual([
      {
        id: 'recent-article',
        category: 'AI',
        title: 'Recent article',
        description: 'Description',
        sourceName: 'Example News',
        url: 'https://example.com/news/recent',
        image: 'https://example.com/news/recent.jpg',
        publishedAt: '2026-12-30T12:00:00.000Z',
      },
    ])
  })

  it('rejects malformed worker responses instead of returning an empty feed', () => {
    expect(() => parseWorkerNewsResponse({ items: [] })).toThrow(
      'News worker returned an invalid response',
    )
  })

  it('requests the worker endpoint with GET and reports HTTP failures', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response('Unavailable', {
        status: 503,
        statusText: 'Service Unavailable',
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchWorkerNewsArticles()).rejects.toThrow(
      'News worker request failed with HTTP 503 Service Unavailable',
    )
    expect(fetchMock).toHaveBeenCalledWith(
      'https://starktechfeed-worker.ragavendrra9.workers.dev',
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
      },
    )
  })
})
