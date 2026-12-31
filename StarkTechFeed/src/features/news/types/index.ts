export interface NewsArticle {
  id: string | number
  title: string
  description: string | null
  url: string
  image: string | null
  publishedAt: string
  category: string | null
  sourceName: string
}

export interface NewsTrendingArticle {
  article: NewsArticle
  sourceCoverage: number
}

export interface NewsFacets {
  categories: string[]
  sources: string[]
}

export interface NewsPagination {
  page: number
  totalPages: number
  total: number
  hasNextPage: boolean
  hasPreviousPage: boolean
}

export interface NewsDashboardSnapshot {
  allRecentArticles: NewsArticle[]
  featuredArticles: NewsArticle[]
  latestArticles: NewsArticle[]
  latestPageItems: NewsArticle[]
  trending: NewsTrendingArticle[]
  facets: NewsFacets
  pagination: NewsPagination
}
