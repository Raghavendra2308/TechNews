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

export interface NewsFacets {
  categories: string[]
  sources: string[]
}

export interface NewsTrendingArticle {
  article: NewsArticle
  sourceCoverage: number
}

export interface NewsApiResponse {
  articles: NewsArticle[]
  pagination: NewsPagination
  featured: NewsArticle | null
  featuredArticles?: NewsArticle[]
  featuredPagination?: NewsPagination
  latestArticleIds?: number[]
  facets?: NewsFacets
  trending: NewsTrendingArticle[]
}
