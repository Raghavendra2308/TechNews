import type { AppDatabase } from '../../../shared/database/db'
import type { NewsArticleRecord } from '../../../shared/database/schema'
import { z } from 'zod'
import { isHttpUrl } from '../../../shared/utils/url'

const storedArticleSchema = z.object({
  id: z.number().int().positive().optional(),
  title: z.string().trim().min(1).max(500),
  description: z
    .string()
    .trim()
    .max(4_000)
    .nullable()
    .transform((value) =>
      value ? value : 'Read the full story for details.',
    ),
  url: z.string().trim().refine((value) => isHttpUrl(value)),
  normalizedUrl: z.string().trim().min(1),
  titleHash: z.string().trim().min(1),
  image: z
    .union([z.string().trim(), z.null(), z.undefined()])
    .transform((value) => value ?? null),
  publishedAt: z.string().trim().min(1),
  category: z.string().trim().nullable(),
  sourceName: z.string().trim().min(1),
  createdAt: z.string().trim().min(1),
})

export const getExistingArticleKeys = async (
  database: AppDatabase,
  titleHashes: readonly string[],
  normalizedUrls: readonly string[],
): Promise<{ titleHashes: Set<string>; normalizedUrls: Set<string> }> => {
  const hashes = [...new Set(titleHashes)]
  const urls = [...new Set(normalizedUrls)]
  const [hashRecords, urlRecords] = await Promise.all([
    hashes.length > 0
      ? database.news.where('titleHash').anyOf(hashes).toArray()
      : Promise.resolve([]),
    urls.length > 0
      ? database.news.where('normalizedUrl').anyOf(urls).toArray()
      : Promise.resolve([]),
  ])

  return {
    titleHashes: new Set(hashRecords.map((record) => record.titleHash)),
    normalizedUrls: new Set(urlRecords.map((record) => record.normalizedUrl)),
  }
}

export const insertArticles = async (
  database: AppDatabase,
  records: NewsArticleRecord[],
): Promise<number> => {
  if (records.length === 0) return 0
  const parsed = records.map((record) => storedArticleSchema.parse(record))
  const lastAdded = await database.news.bulkAdd(parsed, { allKeys: true })
  return lastAdded.length
}
