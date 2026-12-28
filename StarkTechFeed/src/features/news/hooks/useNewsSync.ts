import { useQuery } from '@tanstack/react-query'
import { SETTINGS_QUERY_KEY, useAppSettings } from '../../../shared/hooks/useAppSettings'
import { fetchableNewsSources } from '../../../shared/constants/newsSources'
import { appDb } from '../../../shared/database/db'
import { runNewsIngestion } from '../services/newsIngestion'

export const NEWS_SYNC_QUERY_KEY = ['news', 'sync'] as const

export const useNewsSync = () => {
  const settings = useAppSettings()
  const refreshMinutes = settings.data?.refreshMinutes
  const enabledSources = settings.data?.enabledSources

  const query = useQuery({
    queryKey: [
      ...NEWS_SYNC_QUERY_KEY,
      refreshMinutes ?? 'pending',
      enabledSources ?? [],
    ],
    enabled: settings.isSuccess,
    staleTime: Number.POSITIVE_INFINITY,
    refetchInterval:
      refreshMinutes !== undefined ? refreshMinutes * 60_000 : false,
    refetchOnWindowFocus: false,
    retry: false,
    queryFn: async () => {
      const sources = fetchableNewsSources.filter((source) =>
        enabledSources?.includes(source.name),
      )
      return runNewsIngestion(appDb, { sources })
    },
  })

  return {
    ...query,
    refreshMinutes,
    enabledSources,
    settingsQueryKey: SETTINGS_QUERY_KEY,
  }
}
