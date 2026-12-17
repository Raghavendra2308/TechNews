export interface NewsArticle {
  id: number
  title: string
  description: string | null
  url: string
  image: string | null
  publishedAt: string
  category: string | null
  source: {
    name: string
  }
}

export interface NewsPagination {
  page: number
  limit: number
  total: number
  totalPages: number
  hasNextPage: boolean
}

export interface NewsApiResponse {
  articles: NewsArticle[]
  pagination: NewsPagination
}
