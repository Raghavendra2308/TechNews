import {
  collection,
  documentId,
  onSnapshot,
  query,
  setDoc,
  where,
} from 'firebase/firestore'
import { z } from 'zod'
import {
  blockedNewsSources,
  fetchableNewsSources,
} from '../constants/newsSources'
import {
  DEFAULT_NEWS_REFRESH_MINUTES,
} from '../constants/appConfig'
import type { CloudSettingRecord } from './cloudSchema'
import { documentRef, getCollectionRecords, requireFirestore } from './cloudStore'
import { requireCloudAdmin } from './adminAccess'

export interface AppSettings {
  refreshMinutes: number
  enabledSources: string[]
  serverEnabledSources: string[]
}

export const SETTINGS_QUERY_KEY = ['settings', 'app'] as const

const defaults: AppSettings = {
  refreshMinutes: DEFAULT_NEWS_REFRESH_MINUTES,
  enabledSources: fetchableNewsSources.map((source) => source.name),
  serverEnabledSources: blockedNewsSources.map((source) => source.name),
}

const settingsPatchSchema = z.object({
  refreshMinutes: z.union([z.literal(15), z.literal(30), z.literal(60)]).optional(),
  enabledSources: z.array(z.string().trim().min(1)).optional(),
  serverEnabledSources: z.array(z.string().trim().min(1)).optional(),
})

const settingsFromRecords = (
  records: CloudSettingRecord[],
): AppSettings => {
  const byKey = new Map(records.map((record) => [record.key, record.value]))
  const parsedRefresh = z
    .union([z.literal(15), z.literal(30), z.literal(60)])
    .safeParse(byKey.get('news.refreshMinutes'))
  const allowedNames = new Set(fetchableNewsSources.map((source) => source.name))
  const allowedServerNames = new Set(
    blockedNewsSources.map((source) => source.name),
  )
  const parsedSources = z.array(z.string()).safeParse(
    byKey.get('news.enabledSources'),
  )
  const parsedServerSources = z.array(z.string()).safeParse(
    byKey.get('news.serverEnabledSources'),
  )
  return {
    refreshMinutes: parsedRefresh.success
      ? parsedRefresh.data
      : defaults.refreshMinutes,
    enabledSources: parsedSources.success
      ? parsedSources.data.filter((name) => allowedNames.has(name))
      : defaults.enabledSources,
    serverEnabledSources: parsedServerSources.success
      ? parsedServerSources.data.filter((name) => allowedServerNames.has(name))
      : defaults.serverEnabledSources,
  }
}

export const readCloudAppSettings = async (): Promise<AppSettings> =>
  settingsFromRecords(
    (await getCollectionRecords<{ id: string; value: unknown }>(
      'appSettings',
      [
      where(documentId(), 'in', [
        'news.refreshMinutes',
        'news.enabledSources',
        'news.serverEnabledSources',
      ]),
      ],
    )).map((record) => ({ key: record.id, value: record.value })),
  )

export const subscribeCloudAppSettings = (
  next: (settings: AppSettings) => void,
  error: (error: Error) => void,
) =>
  onSnapshot(
    query(
      collection(requireFirestore(), 'appSettings'),
      where(documentId(), 'in', [
        'news.refreshMinutes',
        'news.enabledSources',
        'news.serverEnabledSources',
      ]),
    ),
    (snapshot) =>
      next(
        settingsFromRecords(
          snapshot.docs.map((document) => ({
            key: document.id,
            value: document.data().value as unknown,
          })),
        ),
      ),
    error,
  )

export const updateCloudAppSettings = async (
  patch: Partial<AppSettings>,
): Promise<void> => {
  await requireCloudAdmin()
  const parsed = settingsPatchSchema.parse(patch)
  const writes: Promise<void>[] = []
  if (parsed.refreshMinutes !== undefined) {
    writes.push(
      setDoc(documentRef('appSettings', 'news.refreshMinutes'), {
        value: parsed.refreshMinutes,
      }),
    )
  }
  if (parsed.enabledSources !== undefined) {
    writes.push(
      setDoc(documentRef('appSettings', 'news.enabledSources'), {
        value: [...new Set(parsed.enabledSources)],
      }),
    )
  }
  if (parsed.serverEnabledSources !== undefined) {
    writes.push(
      setDoc(documentRef('appSettings', 'news.serverEnabledSources'), {
        value: [...new Set(parsed.serverEnabledSources)],
      }),
    )
  }
  await Promise.all(writes)
}
