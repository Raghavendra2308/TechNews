import { applyInitialMigrations } from './migrations/1-initial'
import type { AppDatabase } from './db'

export const readSetting = async <T>(
  database: AppDatabase,
  key: string,
  fallback: T,
): Promise<T> => {
  const record = await database.settings.get(key)
  if (!record) return fallback
  try {
    return JSON.parse(record.value) as T
  } catch {
    return fallback
  }
}

export const writeSetting = async <T>(
  database: AppDatabase,
  key: string,
  value: T,
): Promise<void> => {
  await database.settings.put({ key, value: JSON.stringify(value) })
}

export const ensureSettingsDefaults = (database: AppDatabase): Promise<void> =>
  applyInitialMigrations(database)
