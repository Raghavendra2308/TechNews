import axios from 'axios'
import type { NewsApiResponse } from './news.types'

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'
export const DASHBOARD_PAGE_SIZE = 10
const REQUEST_TIMEOUT_MS = 10_000

export interface NewsFilters {
  category?: string
  source?: string
  search?: string
}

export const fetchNewsPage = async (
  page: number,
  filters: NewsFilters,
  signal?: AbortSignal,
  limit = DASHBOARD_PAGE_SIZE,
  featuredPage = 1,
): Promise<NewsApiResponse> => {
  try {
    const response = await axios.get<NewsApiResponse>(`${API_BASE_URL}/news`, {
      params: {
        page,
        limit,
        featuredPage,
        ...filters,
      },
      signal,
      timeout: REQUEST_TIMEOUT_MS,
    })

    if (response.data.pagination.page !== page) {
      throw new Error(
        `News API returned page ${response.data.pagination.page} while requesting page ${page}`,
      )
    }

    if (
      response.data.featuredPagination &&
      response.data.featuredPagination.page !== featuredPage
    ) {
      throw new Error(
        `News API returned featured page ${response.data.featuredPagination.page} while requesting featured page ${featuredPage}`,
      )
    }

    return response.data
  } catch (error) {
    if (
      axios.isAxiosError(error) &&
      (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT')
    ) {
      throw new Error(
        `News request timed out after ${REQUEST_TIMEOUT_MS / 1_000} seconds. Please retry.`,
      )
    }

    throw error
  }
}
