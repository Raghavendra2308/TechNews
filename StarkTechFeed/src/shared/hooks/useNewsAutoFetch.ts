import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import {
  readNewsAutoFetchEnabled,
  subscribeNewsAutoFetchEnabled,
  updateNewsAutoFetchEnabled,
} from '../firebase/newsAutoFetchRepository'
import { useFirestoreLiveQuery } from './useFirestoreLiveQuery'

export const NEWS_AUTO_FETCH_QUERY_KEY = [
  'settings',
  'news-auto-fetch',
] as const

export const useNewsAutoFetch = () => {
  const queryClient = useQueryClient()
  const listen = useCallback(
    (next: (enabled: boolean) => void, error: (error: Error) => void) =>
      subscribeNewsAutoFetchEnabled(next, error),
    [],
  )
  const query = useFirestoreLiveQuery(
    NEWS_AUTO_FETCH_QUERY_KEY,
    readNewsAutoFetchEnabled,
    listen,
  )

  const setEnabled = useCallback(
    async (enabled: boolean): Promise<void> => {
      await updateNewsAutoFetchEnabled(enabled)
      await queryClient.invalidateQueries({
        queryKey: NEWS_AUTO_FETCH_QUERY_KEY,
      })
    },
    [queryClient],
  )

  return { ...query, setEnabled }
}
