import { useEffect, useState } from 'react'
import {
  useQuery,
  useQueryClient,
  type QueryKey,
  type UseQueryOptions,
} from '@tanstack/react-query'

export type FirestoreListener<T> = (
  onRecords: (records: T) => void,
  onError: (error: Error) => void,
) => () => void

export const useFirestoreLiveQuery = <T>(
  queryKey: QueryKey,
  queryFn: () => Promise<T>,
  listen: FirestoreListener<T>,
  options: Omit<
    UseQueryOptions<T, Error, T, QueryKey>,
    'queryKey' | 'queryFn'
  > = {},
) => {
  const queryClient = useQueryClient()
  const [listenerError, setListenerError] = useState<Error | null>(null)
  const key = JSON.stringify(queryKey)
  const query = useQuery({
    queryKey,
    queryFn,
    retry: false,
    ...options,
  })

  useEffect(() => {
    if (options.enabled === false) return
    return listen(
      (records) => {
        setListenerError(null)
        queryClient.setQueryData(queryKey, records)
      },
      setListenerError,
    )
  }, [key, listen, options.enabled, queryClient])

  return {
    ...query,
    error: query.error ?? listenerError,
    isError: query.isError || listenerError !== null,
  }
}
