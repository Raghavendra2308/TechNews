import type { AppDatabase } from '../db'

export const SETTINGS_REFRESH_KEY = 'news.refreshMinutes'
export const SETTINGS_SOURCES_KEY = 'news.enabledSources'

/**
 * Dexie owns the table layout; this migration only seeds default settings so a
 * fresh browser profile behaves like a configured deployment.
 */
export const applyInitialMigrations = async (
  database: AppDatabase,
): Promise<void> => {
  const existing = await database.settings
    .where('key')
    .anyOf([SETTINGS_REFRESH_KEY, SETTINGS_SOURCES_KEY])
    .primaryKeys()
  if (existing.length >= 2) return

  await database.settings.bulkPut([
    { key: SETTINGS_REFRESH_KEY, value: JSON.stringify(30) },
    {
      key: SETTINGS_SOURCES_KEY,
      value: JSON.stringify([
        'Hacker News',
        'Dev.to',
        'Rest of World',
        'The Register',
        'CNBC Technology',
        'Google Blog',
        'NVIDIA Newsroom',
        'Python Insider',
        'Rust Blog',
        'Inside Java',
        'Spring',
        'React Releases',
        'Express Releases',
        'Visual Studio Code Releases',
        'LLVM Releases',
      ]),
    },
  ])
}
