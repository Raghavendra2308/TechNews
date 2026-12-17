import axios from 'axios'
import type { NewsApiResponse, NewsArticle } from './news.types'

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'
const PAGE_SIZE = 100

export interface NewsFilters {
  category?: string
  source?: string
  search?: string
}

const fetchNewsPage = async (
  page: number,
  filters: NewsFilters,
): Promise<NewsApiResponse> => {
  const response = await axios.get<NewsApiResponse>(`${API_BASE_URL}/news`, {
    params: {
      page,
      limit: PAGE_SIZE,
      ...filters,
    },
  })

  return response.data
}

const deduplicateArticles = (articles: NewsArticle[]): NewsArticle[] => {
  const unique: NewsArticle[] = []
  const seenIds = new Set<number>()
  const seenUrls = new Set<string>()

  for (const article of articles) {
    const url = article.url.trim()
    if (seenIds.has(article.id) || (url && seenUrls.has(url))) continue

    seenIds.add(article.id)
    if (url) seenUrls.add(url)
    unique.push(article)
  }

  return unique.sort((left, right) => {
    const dateDifference =
      new Date(right.publishedAt).getTime() -
      new Date(left.publishedAt).getTime()
    return dateDifference || right.id - left.id
  })
}

export const fetchAllNews = async (
  filters: NewsFilters = {},
): Promise<NewsArticle[]> => {
  let page = 1
  let result = await fetchNewsPage(page, filters)
  const articles = [...result.articles]
  const totalPages = result.pagination.totalPages

  while (result.pagination.hasNextPage && page < totalPages) {
    page += 1
    result = await fetchNewsPage(page, filters)
    if (result.pagination.page !== page) {
      throw new Error(
        `News API returned page ${result.pagination.page} while requesting page ${page}`,
      )
    }
    articles.push(...result.articles)
  }

  return deduplicateArticles(articles)
}
