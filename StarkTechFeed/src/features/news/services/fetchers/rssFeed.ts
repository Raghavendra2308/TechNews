import { fetchTextWithRetry } from './http'
import type { RawArticleInput } from '../sourceFetchers'
import { toPlainText } from '../../../../shared/utils/text'

type XmlValue =
  | string
  | number
  | boolean
  | null
  | XmlValue[]
  | { [key: string]: XmlValue }

type XmlObject = { [key: string]: XmlValue }

const isXmlObject = (value: unknown): value is XmlObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const firstValue = (value: XmlValue | undefined): XmlValue | null =>
  Array.isArray(value) ? value[0] ?? null : value ?? null

const getXmlChild = (item: XmlObject, name: string): XmlValue | null => {
  const key = Object.keys(item).find(
    (candidate) => candidate.toLowerCase() === name.toLowerCase(),
  )
  return key ? firstValue(item[key]) : null
}

const xmlText = (value: XmlValue | null): string | null => {
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value).trim() || null
  }
  if (!isXmlObject(value)) return null
  return xmlText(value['#text'] ?? value['#cdata'])
}

const firstXmlChildText = (
  item: XmlObject,
  names: string[],
): string | null => {
  for (const name of names) {
    const text = xmlText(getXmlChild(item, name))
    if (text) return text
  }
  return null
}

const findXmlItems = (value: XmlValue): XmlObject[] => {
  if (Array.isArray(value)) return value.flatMap(findXmlItems)
  if (!isXmlObject(value)) return []

  return Object.entries(value).flatMap(([name, child]) => {
    if (name.toLowerCase() === 'item' || name.toLowerCase() === 'entry') {
      const items = Array.isArray(child) ? child : [child]
      return items.filter(isXmlObject)
    }
    return findXmlItems(child)
  })
}

const extractXmlLink = (item: XmlObject): string | null => {
  const link = getXmlChild(item, 'link')
  if (isXmlObject(link)) {
    const href = xmlText(link['@_href'])
    if (href) return href
  }
  return xmlText(link)
}

const extractXmlImage = (
  item: XmlObject,
  html: string | null,
): string | null => {
  for (const name of ['media:content', 'media:thumbnail', 'enclosure']) {
    const media = getXmlChild(item, name)
    if (!isXmlObject(media)) continue
    const url = xmlText(media['@_url'])
    const type = xmlText(media['@_type'])
    if (url && (!type || /^image\//i.test(type))) return url
  }

  const inlineMatch = html?.match(
    /<img\b[^>]*?\b(?:src|data-src)=["']([^"']+)["']/i,
  )
  return inlineMatch?.[1]?.trim() ?? null
}

const findXmlArticles = async (
  xml: string,
  sourceName: string,
): Promise<RawArticleInput[]> => {
  const { XMLParser, XMLValidator } = await import('fast-xml-parser')
  if (XMLValidator.validate(xml) !== true) {
    throw new Error('The feed is not valid XML')
  }

  const parsed: unknown = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    textNodeName: '#text',
    cdataPropName: '#cdata',
    parseTagValue: false,
    trimValues: true,
  }).parse(xml)
  if (!isXmlObject(parsed)) {
    throw new Error('The feed has an invalid XML document shape')
  }

  return findXmlItems(parsed).flatMap((item) => {
    const rawTitle = firstXmlChildText(item, ['title'])
    const title = rawTitle ? toPlainText(rawTitle) : null
    const link =
      extractXmlLink(item) ?? firstXmlChildText(item, ['link', 'guid'])
    if (!title || !link) return []

    const rawHtml = firstXmlChildText(item, [
      'content',
      'content:encoded',
      'summary',
      'description',
    ])
    return [{
      title,
      description: rawHtml ? toPlainText(rawHtml) || null : null,
      url: link,
      image: extractXmlImage(item, rawHtml),
      publishedAt: firstXmlChildText(item, [
        'pubDate',
        'published',
        'updated',
        'date',
        'dc:date',
      ]),
      sourceName,
    }]
  })
}

const parseXml = (xml: string): Document => {
  const document = new DOMParser().parseFromString(xml, 'text/xml')
  if (document.querySelector('parsererror')) {
    throw new Error('The feed is not valid XML')
  }
  return document
}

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
  if (typeof DOMParser === 'undefined') {
    return findXmlArticles(xml, sourceName)
  }
  const document = parseXml(xml)
  const items = [...document.querySelectorAll('item, entry')]

  return items.flatMap((item) => {
    const rawTitle = firstChildText(item, ['title'])
    const title = rawTitle ? toPlainText(rawTitle) : null
    const link =
      extractLink(item) ?? firstChildText(item, ['link', 'guid']) ?? null
    if (!title || !link) return []

    const rawHtml = firstChildText(item, [
      'content',
      'content:encoded',
      'summary',
      'description',
    ])
    const description = rawHtml ? toPlainText(rawHtml) || null : null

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
