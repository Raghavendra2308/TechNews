import { describe, expect, it, vi } from 'vitest'
import { createAppDatabase } from '../../src/shared/database/db'
import { migrateLocalDataToCloud } from '../../src/shared/firebase/localDataMigration'

vi.mock('../../src/shared/firebase/adminAccess', () => ({
  requireCloudAdmin: vi.fn().mockResolvedValue(undefined),
}))

describe('local data migration', () => {
  it('leaves local news in IndexedDB and does not include it in Firestore migration', async () => {
    const database = createAppDatabase(`migration-test-${crypto.randomUUID()}`)
    await database.news.add({
      title: 'Local feed article',
      description: 'Fetched technology news',
      url: 'https://example.com/news',
      normalizedUrl: 'https://example.com/news',
      titleHash: 'local-news-hash',
      image: null,
      publishedAt: new Date().toISOString(),
      category: 'Tech',
      sourceName: 'Example',
      createdAt: new Date().toISOString(),
    })

    try {
      const result = await migrateLocalDataToCloud(database)

      expect(result).not.toHaveProperty('news')
      expect(result.alreadyPresent).toBe(0)
      expect(await database.news.count()).toBe(1)
    } finally {
      await database.delete()
    }
  })
})
