export interface FeaturedRotationArticle {
  id: number
  url: string
}

export const normalizeFeaturedArticleUrl = (value: string): string | null => {
  try {
    const url = new URL(value.trim())
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null

    url.protocol = 'https:'
    url.hostname = url.hostname.toLowerCase().replace(/^www\./, '')
    url.port = ''
    url.hash = ''
    url.pathname = url.pathname.replace(/\/+$/, '') || '/'
    for (const key of [...url.searchParams.keys()]) {
      if (
        /^utm_/i.test(key) ||
        /^(fbclid|gclid|dclid|mc_cid|mc_eid|ref|ref_src)$/i.test(key)
      ) {
        url.searchParams.delete(key)
      }
    }
    url.searchParams.sort()

    return `${url.hostname}${url.pathname}${url.search}`
  } catch {
    return null
  }
}

export class FeaturedRotationHistory {
  private readonly displayedIds = new Set<number>()
  private readonly displayedUrls = new Set<string>()

  hasDisplayed(article: FeaturedRotationArticle): boolean {
    const normalizedUrl = normalizeFeaturedArticleUrl(article.url)
    return (
      this.displayedIds.has(article.id) ||
      (normalizedUrl !== null && this.displayedUrls.has(normalizedUrl))
    )
  }

  markDisplayed(article: FeaturedRotationArticle): boolean {
    if (this.hasDisplayed(article)) return false

    this.displayedIds.add(article.id)
    const normalizedUrl = normalizeFeaturedArticleUrl(article.url)
    if (normalizedUrl !== null) {
      this.displayedUrls.add(normalizedUrl)
    }
    return true
  }

  getUnseen<T extends FeaturedRotationArticle>(articles: T[]): T[] {
    return articles.filter((article) => !this.hasDisplayed(article))
  }

  reset(): void {
    this.displayedIds.clear()
    this.displayedUrls.clear()
  }
}
