import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { DEFAULT_NEWS_REFRESH_MINUTES } from '../constants/appConfig'
import { fetchableNewsSources } from '../constants/newsSources'
import { appDb } from '../database/db'
import {
  ensureSettingsDefaults,
  readSetting,
  writeSetting,
} from '../database/settingsRepository'
import { requireAdminAuthorization } from '../../features/auth/services/firebaseAuthService'
import { z } from 'zod'

const appSettingsPatchSchema = z.object({
  refreshMinutes: z.union([z.literal(15), z.literal(30), z.literal(60)]).optional(),
  enabledSources: z.array(z.string().trim().min(1)).optional(),
})

export const SETTINGS_QUERY_KEY = ['settings', 'app'] as const

export interface AppSettings {
  refreshMinutes: number
  enabledSources: string[]
}

export const readAppSettings = async (): Promise<AppSettings> => {
  await ensureSettingsDefaults(appDb)
  const [refreshMinutes, enabledSources] = await Promise.all([
    readSetting(appDb, 'news.refreshMinutes', DEFAULT_NEWS_REFRESH_MINUTES),
    readSetting<string[]>(
      appDb,
      'news.enabledSources',
      fetchableNewsSources.map((source) => source.name),
    ),
  ])
  return { refreshMinutes, enabledSources }
}

export const useAppSettings = () => {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: SETTINGS_QUERY_KEY,
    queryFn: readAppSettings,
    staleTime: 5 * 60_000,
  })

  const updateSettings = useCallback(
    async (patch: Partial<AppSettings>): Promise<void> => {
      await requireAdminAuthorization(appDb)
      const parsed = appSettingsPatchSchema.parse(patch)
      if (parsed.refreshMinutes !== undefined) {
          await writeSetting(appDb, 'news.refreshMinutes', parsed.refreshMinutes)
      }
      if (parsed.enabledSources !== undefined) {
        await writeSetting(
          appDb,
          'news.enabledSources',
            parsed.enabledSources,
        )
      }
      await queryClient.invalidateQueries({ queryKey: SETTINGS_QUERY_KEY })
      await queryClient.invalidateQueries({ queryKey: ['news'] })
    },
    [queryClient],
  )

  return { ...query, updateSettings }
}
