import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchRssArticles } from '../../src/features/news/services/fetchers/rssFeed'

describe('RSS fetcher in the scheduled Node worker', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('parses RSS feed XML without a browser DOMParser', async () => {
    const xml = `<?xml version="1.0"?>
      <rss><channel><item>
        <title>New AI platform &amp; tools</title>
        <link>https://example.test/ai</link>
        <description>Latest technology release</description>
        <pubDate>2026-12-30T11:00:00Z</pubDate>
      </item></channel></rss>`

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(xml, { status: 200 })),
    )

    await expect(
      fetchRssArticles('https://example.test/feed.xml', 'Test Source'),
    ).resolves.toEqual([
      {
        title: 'New AI platform & tools',
        description: 'Latest technology release',
        url: 'https://example.test/ai',
        image: null,
        publishedAt: '2026-12-30T11:00:00Z',
        sourceName: 'Test Source',
      },
    ])
  })

  it('parses Atom links and CDATA content in Node', async () => {
    const xml = `<feed xmlns="http://www.w3.org/2005/Atom"><entry>
      <title>New platform release</title>
      <link href="https://example.test/platform" rel="alternate"/>
      <content type="html"><![CDATA[<p>New <b>platform</b> features</p>]]></content>
      <updated>2026-12-30T11:00:00Z</updated>
    </entry></feed>`

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(xml, { status: 200 })),
    )

    await expect(
      fetchRssArticles('https://example.test/atom.xml', 'Test Source'),
    ).resolves.toEqual([
      {
        title: 'New platform release',
        description: 'New platform features',
        url: 'https://example.test/platform',
        image: null,
        publishedAt: '2026-12-30T11:00:00Z',
        sourceName: 'Test Source',
      },
    ])
  })
})
