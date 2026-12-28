import { fetchTextWithRetry } from './http'
import type { RawArticleInput } from '../sourceFetchers'

const parseXml = (xml: string): Document => {
  const document = new DOMParser().parseFromString(xml, 'text/xml')
  if (document.querySelector('parsererror')) {
    throw new Error('The feed is not valid XML')
  }
  return document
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

const childByName = (
  element: Element,
  name: string,
): Element | null =>
  [...element.children].find(
    (child) => child.nodeName.toLowerCase() === name.toLowerCase(),
  ) ?? null

const firstChildText = (element: Element, names: string[]): string | null => {
  for (const name of names) {
    const child = childByName(element, name)
    const text = child?.textContent?.trim()
    if (text) return text
  }
  return null
}

const extractLink = (item: Element): string | null => {
  const linkElement = childByName(item, 'link')
  if (!linkElement) return null
  const href = linkElement.getAttribute('href')
  if (href) return href
  return linkElement.textContent?.trim() ?? null
}

const extractImage = (item: Element, html: string | null): string | null => {
  for (const name of ['media:content', 'media:thumbnail', 'enclosure']) {
    const media = [...item.children].find(
      (child) => child.nodeName.toLowerCase() === name.toLowerCase(),
    )
    const url = media?.getAttribute('url')
    const type = media?.getAttribute('type')
    if (url && (!type || /^image\//i.test(type))) return url
  }

  const inlineMatch = html?.match(
    /<img\b[^>]*?\b(?:src|data-src)=["']([^"']+)["']/i,
  )
  return inlineMatch?.[1]?.trim() ?? null
}

const extractPublishedAt = (item: Element): string | null =>
  firstChildText(item, ['pubDate', 'published', 'updated', 'date', 'dc:date'])

export const fetchRssArticles = async (
  feedUrl: string,
  sourceName: string,
): Promise<RawArticleInput[]> => {
  const xml = await fetchTextWithRetry(feedUrl)
  const document = parseXml(xml)
  const items = [...document.querySelectorAll('item, entry')]

  return items.flatMap((item) => {
    const title = firstChildText(item, ['title'])
    const link =
      extractLink(item) ?? firstChildText(item, ['link', 'guid']) ?? null
    if (!title || !link) return []

    const rawHtml = firstChildText(item, [
      'content',
      'content:encoded',
      'summary',
      'description',
    ])
    const description = rawHtml ? stripTags(rawHtml) || null : null

    return [
      {
        title,
        description,
        url: link,
        image: extractImage(item, rawHtml),
        publishedAt: extractPublishedAt(item),
        sourceName,
      },
    ]
  })
}
