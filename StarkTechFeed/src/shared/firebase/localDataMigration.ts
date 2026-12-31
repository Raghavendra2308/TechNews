import { runTransaction } from 'firebase/firestore'
import type { AppDatabase } from '../database/db'
import type {
  BirthdayRecord,
  OfficeEventRecord,
  SourceRunRecord,
} from '../database/schema'
import { requireCloudAdmin } from './adminAccess'
import {
  documentRef,
  requireFirestore,
} from './cloudStore'
import {
  addSharedAsset,
  hasSharedAsset,
} from './assetsCloudRepository'

const SOURCE_ID_KEY = 'cloud.migration.sourceId'
const COMPLETED_KEY = 'cloud.migration.completedAt'
const SHARED_SETTING_KEYS = new Set([
  'news.refreshMinutes',
  'news.enabledSources',
  'news.serverEnabledSources',
])

export interface LocalDataCounts {
  news: number
  officeEvents: number
  birthdays: number
  assets: number
  settings: number
  sourceRuns: number
  completedAt: string | null
}

export interface MigrationProgress {
  phase: string
  completed: number
  total: number
}

export interface LocalMigrationResult {
  officeEvents: number
  birthdays: number
  assets: number
  settings: number
  sourceRuns: number
  alreadyPresent: number
}

const parseStoredValue = <T>(value: string): T => {
  try {
    return JSON.parse(value) as T
  } catch {
    throw new Error('A local application setting is malformed and cannot be migrated.')
  }
}

const getSourceId = async (database: AppDatabase): Promise<string> => {
  const record = await database.settings.get(SOURCE_ID_KEY)
  if (record) {
    const parsed = parseStoredValue<unknown>(record.value)
    if (typeof parsed === 'string' && parsed.length > 0) return parsed
  }
  const id = crypto.randomUUID().replaceAll('-', '')
  await database.settings.put({
    key: SOURCE_ID_KEY,
    value: JSON.stringify(id),
  })
  return id
}

const legacyDocumentId = (
  sourceId: string,
  category: string,
  recordId: number,
): string => `legacy_${sourceId}_${category}_${recordId}`

const withoutLocalId = <T extends { id?: number }>(
  record: T,
): Omit<T, 'id'> => {
  const data = { ...record }
  delete data.id
  return data
}

const saveIfMissing = async (
  collectionName: string,
  id: string,
  data: Record<string, unknown>,
): Promise<boolean> => {
  const reference = documentRef(collectionName, id)
  return runTransaction(requireFirestore(), async (transaction) => {
    const existing = await transaction.get(reference)
    if (existing.exists()) return false
    transaction.set(reference, data)
    return true
  })
}

export const getLocalDataCounts = async (
  database: AppDatabase,
): Promise<LocalDataCounts> => {
  const [
    news,
    officeEvents,
    birthdays,
    assets,
    settings,
    sourceRuns,
    marker,
  ] = await Promise.all([
    database.news.count(),
    database.officeEvents.count(),
    database.birthdays.count(),
    database.assets.count(),
    database.settings
      .where('key')
      .anyOf([...SHARED_SETTING_KEYS])
      .count(),
    database.sourceRuns.count(),
    database.settings.get(COMPLETED_KEY),
  ])
  return {
    news,
    officeEvents,
    birthdays,
    assets,
    settings,
    sourceRuns,
    completedAt: marker
      ? parseStoredValue<string>(marker.value)
      : null,
  }
}

export const migrateLocalDataToCloud = async (
  database: AppDatabase,
  onProgress: (progress: MigrationProgress) => void = () => undefined,
): Promise<LocalMigrationResult> => {
  await requireCloudAdmin()
  const sourceId = await getSourceId(database)
  const [officeEvents, birthdays, assets, settings, sourceRuns] =
    await Promise.all([
      database.officeEvents.toArray(),
      database.birthdays.toArray(),
      database.assets.toArray(),
      database.settings
        .where('key')
        .anyOf([...SHARED_SETTING_KEYS])
        .toArray(),
      database.sourceRuns.toArray(),
    ])

  const result: LocalMigrationResult = {
    officeEvents: 0,
    birthdays: 0,
    assets: 0,
    settings: 0,
    sourceRuns: 0,
    alreadyPresent: 0,
  }
  const total =
    officeEvents.length +
    birthdays.length +
    assets.length +
    settings.length +
    sourceRuns.length
  let completed = 0
  const advance = (phase: string) => {
    completed += 1
    onProgress({ phase, completed, total })
  }
  const ownerIds = new Map<string, string>()

  for (const record of officeEvents as OfficeEventRecord[]) {
    if (record.id === undefined) {
      throw new Error('A local office event is missing its IndexedDB ID.')
    }
    const id = legacyDocumentId(sourceId, 'event', record.id)
    ownerIds.set(`event-image:${record.id}`, id)
    if (
      await saveIfMissing('officeEvents', id, withoutLocalId(record))
    ) result.officeEvents += 1
    else result.alreadyPresent += 1
    advance('Office events')
  }

  for (const record of birthdays as BirthdayRecord[]) {
    if (record.id === undefined) {
      throw new Error('A local birthday record is missing its IndexedDB ID.')
    }
    const id = legacyDocumentId(sourceId, 'birthday', record.id)
    ownerIds.set(`birthday-photo:${record.id}`, id)
    if (await saveIfMissing('birthdays', id, withoutLocalId(record))) result.birthdays += 1
    else result.alreadyPresent += 1
    advance('Birthdays')
  }

  for (const asset of assets) {
    if (asset.id === undefined) {
      throw new Error('A local image is missing its IndexedDB ID.')
    }
    const ownerId = ownerIds.get(`${asset.kind}:${asset.ownerId}`)
    if (!ownerId) {
      throw new Error(
        `Image ${asset.originalName} has no matching local event or birthday.`,
      )
    }
    const id = legacyDocumentId(sourceId, 'asset', asset.id)
    if (await hasSharedAsset(id)) {
      result.alreadyPresent += 1
      advance('Images')
      continue
    }
    const file = new File([asset.blob], asset.originalName, {
      type: asset.mimeType,
    })
    await addSharedAsset({
      kind: asset.kind,
      ownerId,
      file,
      assetId: id,
    })
    result.assets += 1
    advance('Images')
  }

  for (const record of settings) {
    const value = parseStoredValue<unknown>(record.value)
    const id = record.key
    if (
      await saveIfMissing('appSettings', id, {
        value,
      })
    ) {
      result.settings += 1
    } else {
      result.alreadyPresent += 1
    }
    advance('Settings')
  }

  for (const record of sourceRuns as SourceRunRecord[]) {
    const id = record.sourceName
    if (
      await saveIfMissing('sourceRuns', id, {
        ...record,
      })
    ) {
      result.sourceRuns += 1
    } else {
      result.alreadyPresent += 1
    }
    advance('News source status')
  }

  await database.settings.put({
    key: COMPLETED_KEY,
    value: JSON.stringify(new Date().toISOString()),
  })
  return result
}
