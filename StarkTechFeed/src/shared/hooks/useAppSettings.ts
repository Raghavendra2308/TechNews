import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import {
  readCloudAppSettings,
  SETTINGS_QUERY_KEY,
  subscribeCloudAppSettings,
  updateCloudAppSettings,
  type AppSettings,
} from '../firebase/settingsCloudRepository'
import { useFirestoreLiveQuery } from './useFirestoreLiveQuery'

export { SETTINGS_QUERY_KEY }
export type { AppSettings }

export const useAppSettings = () => {
  const queryClient = useQueryClient()
  const listen = useCallback(
    (next: (settings: AppSettings) => void, error: (error: Error) => void) =>
      subscribeCloudAppSettings(next, error),
    [],
  )
  const query = useFirestoreLiveQuery(
    SETTINGS_QUERY_KEY,
    readCloudAppSettings,
    listen,
  )

  const updateSettings = useCallback(
    async (patch: Partial<AppSettings>): Promise<void> => {
      await updateCloudAppSettings(patch)
      await queryClient.invalidateQueries({ queryKey: SETTINGS_QUERY_KEY })
    },
    [queryClient],
  )

  return { ...query, updateSettings }
}
