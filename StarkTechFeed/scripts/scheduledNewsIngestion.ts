import { cert, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { env } from 'node:process'
import { z } from 'zod'
import { NEWS_RETENTION_MS } from '../src/shared/constants/appConfig'
import {
  selectScheduledNewsSources,
  type NewsSourceConfig,
} from '../src/shared/constants/newsSources'
import type {
  NewsArticleRecord,
  SourceRunRecord,
} from '../src/shared/database/schema'
import { parseNewsAutoFetchEnabled } from '../src/shared/firebase/newsAutoFetchSettings'
import { normalizeArticleUrl } from '../src/shared/utils/url'
import { createArticleIdentityHash } from '../src/features/news/utils/identity'
import {
  createSourceFetchers,
  type RawArticleInput,
} from '../src/features/news/services/sourceFetchers'
import { prepareIngestionBatch } from '../src/features/news/services/newsPreparation'
import {
  isScheduledFetchDue,
  parseScheduledRefreshMinutes,
} from '../src/features/news/services/scheduledNewsPolicy'

const serviceAccountSchema = z.object({
  project_id: z.string().min(1),
  client_email: z.string().email(),
  private_key: z.string().min(1),
}).passthrough()

const appSettingsCollection = 'appSettings'
const newsCollection = 'news'
const sourceRunsCollection = 'sourceRuns'
const keyQueryLimit = 30
const writeBatchLimit = 450
const sourceConcurrency = 5

const settingValueSchema = z.object({ value: z.unknown() }).strict()
const sourceRunSchema = z.object({
  sourceName: z.string().min(1),
  lastSuccessAt: z.string().nullable(),
  lastError: z.string().nullable(),
  insertedTotal: z.number().int().nonnegative(),
  lastInserted: z.number().int().nonnegative(),
}).strict()

const chunksOf = <T>(values: readonly T[], size: number): T[][] => {
  const chunks: T[][] = []
  for (let index = 0; index < values.length; index += size) {
    chunks.push(values.slice(index, index + size))
  }
  return chunks
}

const readSetting = async (
  database: ReturnType<typeof getFirestore>,
  id: string,
): Promise<unknown | null> => {
  const snapshot = await database
    .collection(appSettingsCollection)
    .doc(id)
    .get()
  if (!snapshot.exists) return null
  const parsed = settingValueSchema.safeParse(snapshot.data())
  if (!parsed.success) {
    throw new Error(`Firestore setting "${id}" has an invalid shape.`)
  }
  return parsed.data.value
}

const readMaintenanceMode = async (
  database: ReturnType<typeof getFirestore>,
): Promise<boolean> => {
  const snapshot = await database
    .collection(appSettingsCollection)
    .doc('siteMaintenance')
    .get()
  if (!snapshot.exists) return false
  const parsed = z.object({ enabled: z.boolean() }).strict().safeParse(
    snapshot.data(),
  )
  if (!parsed.success) {
    throw new Error('Firestore site maintenance setting is invalid.')
  }
  return parsed.data.enabled
}

const readRefreshMinutes = async (
  database: ReturnType<typeof getFirestore>,
): Promise<number> => {
  const value = await readSetting(database, 'news.refreshMinutes')
  if (value === null) return parseScheduledRefreshMinutes(undefined)
  if (value === 15 || value === 30 || value === 60) return value
  throw new Error('Firestore news refresh interval must be 15, 30, or 60.')
}

const readEnabledSources = async (
  database: ReturnType<typeof getFirestore>,
): Promise<NewsSourceConfig[]> => {
  const [browserValue, serverValue] = await Promise.all([
    readSetting(database, 'news.enabledSources'),
    readSetting(database, 'news.serverEnabledSources'),
  ])
  const parseSourceNames = (
    value: unknown | null,
    settingName: string,
  ): string[] | undefined => {
    if (value === null) return undefined
    const parsed = z.array(z.string()).safeParse(value)
    if (!parsed.success) {
      throw new Error(`Firestore ${settingName} setting is invalid.`)
    }
    return parsed.data
  }

  return selectScheduledNewsSources(
    parseSourceNames(browserValue, 'enabled news sources'),
    parseSourceNames(serverValue, 'server-enabled news sources'),
  )
}

const readLastScheduledRun = async (
  database: ReturnType<typeof getFirestore>,
): Promise<string | null> => {
  const value = await readSetting(database, 'news.autoFetchLastRunAt')
  if (value === null) return null
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    throw new Error('Firestore last scheduled news run time is invalid.')
  }
  return value
}

const readExistingArticleKeys = async (
  database: ReturnType<typeof getFirestore>,
  titleHashes: readonly string[],
  normalizedUrls: readonly string[],
): Promise<{ titleHashes: Set<string>; normalizedUrls: Set<string> }> => {
  const uniqueHashes = [...new Set(titleHashes)]
  const uniqueUrls = [...new Set(normalizedUrls)]
  const [hashSnapshots, urlSnapshots] = await Promise.all([
    Promise.all(
      chunksOf(uniqueHashes, keyQueryLimit).map((chunk) =>
        database.collection(newsCollection)
          .where('titleHash', 'in', chunk)
          .get(),
      ),
    ),
    Promise.all(
      chunksOf(uniqueUrls, keyQueryLimit).map((chunk) =>
        database.collection(newsCollection)
          .where('normalizedUrl', 'in', chunk)
          .get(),
      ),
    ),
  ])
  return {
    titleHashes: new Set(
      hashSnapshots.flatMap((snapshot) =>
        snapshot.docs.map((document) => document.get('titleHash') as string),
      ),
    ),
    normalizedUrls: new Set(
      urlSnapshots.flatMap((snapshot) =>
        snapshot.docs.map((document) => document.get('normalizedUrl') as string),
      ),
    ),
  }
}

const insertArticles = async (
  database: ReturnType<typeof getFirestore>,
  records: readonly NewsArticleRecord[],
): Promise<void> => {
  for (const chunk of chunksOf(records, writeBatchLimit)) {
    const batch = database.batch()
    for (const record of chunk) {
      batch.create(
        database.collection(newsCollection).doc(record.titleHash),
        record,
      )
    }
    await batch.commit()
  }
}

const deleteExpiredArticles = async (
  database: ReturnType<typeof getFirestore>,
  cutoffIso: string,
): Promise<number> => {
  const expired = await database
    .collection(newsCollection)
    .where('publishedAt', '<', cutoffIso)
    .get()
  let deleted = 0
  for (const chunk of chunksOf(expired.docs, writeBatchLimit)) {
    const batch = database.batch()
    chunk.forEach((document) => batch.delete(document.ref))
    await batch.commit()
    deleted += chunk.length
  }
  return deleted
}

const saveSourceRuns = async (
  database: ReturnType<typeof getFirestore>,
  outcomes: Array<{
    source: string
    success: boolean
    inserted: number
    error: string | null
  }>,
  now: Date,
): Promise<void> => {
  for (const outcome of outcomes) {
    const ref = database.collection(sourceRunsCollection).doc(outcome.source)
    const snapshot = await ref.get()
    const previous = snapshot.exists
      ? sourceRunSchema.parse(snapshot.data())
      : null
    const record: SourceRunRecord = {
      sourceName: outcome.source,
      lastSuccessAt: outcome.success
        ? now.toISOString()
        : previous?.lastSuccessAt ?? null,
      lastError: outcome.error,
      insertedTotal: (previous?.insertedTotal ?? 0) + outcome.inserted,
      lastInserted: outcome.inserted,
    }
    await ref.set(record)
  }
}

const loadServiceAccount = () => {
  const raw = env.FIREBASE_SERVICE_ACCOUNT_JSON
  if (!raw) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is not configured.')
  }
  let json: unknown
  try {
    json = JSON.parse(raw) as unknown
  } catch {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON must be valid JSON.')
  }
  const account = serviceAccountSchema.parse(json)
  return {
    projectId: account.project_id,
    clientEmail: account.client_email,
    privateKey: account.private_key.replace(/\\n/g, '\n'),
  }
}

const createDatabase = () => {
  const serviceAccount = loadServiceAccount()
  const app = initializeApp({
    credential: cert(serviceAccount),
    projectId: serviceAccount.projectId,
  })
  return getFirestore(app)
}

const main = async (): Promise<void> => {
  const database = createDatabase()
  const autoFetchSetting = await database
    .collection(appSettingsCollection)
    .doc('news.autoFetchEnabled')
    .get()
  const autoFetchEnabled = parseNewsAutoFetchEnabled(
    autoFetchSetting.exists ? autoFetchSetting.data() : null,
  )
  if (!autoFetchEnabled) {
    console.log('Scheduled news fetching is paused by the administrator.')
    return
  }
  if (await readMaintenanceMode(database)) {
    console.log('Scheduled news fetching skipped during site maintenance.')
    return
  }

  const now = new Date()
  const refreshMinutes = await readRefreshMinutes(database)
  const lastRunAt = await readLastScheduledRun(database)
  const force = env.FORCE_NEWS_FETCH === 'true'
  if (!isScheduledFetchDue(now, lastRunAt, refreshMinutes, force)) {
    console.log('Scheduled news refresh is not due yet.')
    return
  }

  const sources = await readEnabledSources(database)
  if (sources.length === 0) {
    console.log('No news sources are enabled; nothing to fetch.')
    return
  }

  await database
    .collection(appSettingsCollection)
    .doc('news.autoFetchLastRunAt')
    .set({ value: now.toISOString() })

  const fetchers = new Map(
    createSourceFetchers(sources).map(({ source, fetcher }) => [
      source.name,
      fetcher,
    ]),
  )
  const collected: RawArticleInput[] = []
  const outcomes: Array<{
    source: string
    success: boolean
    fetched: number
    inserted: number
    error: string | null
  }> = []
  let nextIndex = 0
  const worker = async (): Promise<void> => {
    while (nextIndex < sources.length) {
      const source = sources[nextIndex]
      nextIndex += 1
      try {
        const fetcher = fetchers.get(source.name)
        if (!fetcher) throw new Error('No fetcher configured for the source.')
        const articles = (await fetcher()).map((article) => ({
          ...article,
          sourceName: source.name,
        }))
        collected.push(...articles)
        outcomes.push({
          source: source.name,
          success: true,
          fetched: articles.length,
          inserted: 0,
          error: null,
        })
      } catch (error) {
        outcomes.push({
          source: source.name,
          success: false,
          fetched: 0,
          inserted: 0,
          error:
            error instanceof Error ? error.message : 'The source request failed.',
        })
      }
    }
  }

  await Promise.all(
    Array.from(
      { length: Math.min(sourceConcurrency, sources.length) },
      () => worker(),
    ),
  )

  const normalizedUrls = collected.map(
    (article) => normalizeArticleUrl(article.url) ?? `raw:${article.url}`,
  )
  const titleHashes = collected.map((article, index) =>
    createArticleIdentityHash(article.title, normalizedUrls[index] ?? ''),
  )
  const existingKeys = await readExistingArticleKeys(
    database,
    titleHashes,
    normalizedUrls,
  )
  const records = prepareIngestionBatch(collected, now, existingKeys)

  const settingsAfterFetch = await database
    .collection(appSettingsCollection)
    .doc('news.autoFetchEnabled')
    .get()
  if (
    !parseNewsAutoFetchEnabled(
      settingsAfterFetch.exists ? settingsAfterFetch.data() : null,
    ) ||
    await readMaintenanceMode(database)
  ) {
    console.log('News fetching was paused before results could be published.')
    return
  }

  await insertArticles(database, records)
  const cutoffIso = new Date(now.getTime() - NEWS_RETENTION_MS).toISOString()
  const deleted = await deleteExpiredArticles(database, cutoffIso)
  const insertedBySource = new Map<string, number>()
  for (const record of records) {
    insertedBySource.set(
      record.sourceName,
      (insertedBySource.get(record.sourceName) ?? 0) + 1,
    )
  }
  outcomes.forEach((outcome) => {
    outcome.inserted = insertedBySource.get(outcome.source) ?? 0
  })
  await saveSourceRuns(database, outcomes, now)

  const failures = outcomes.filter((outcome) => !outcome.success)
  console.log(
    `Scheduled news refresh completed: ${records.length} inserted, ${deleted} expired removed, ${failures.length}/${outcomes.length} sources failed.`,
  )
  for (const failure of failures) {
    console.error(`${failure.source}: ${failure.error ?? 'Unknown fetch error'}`)
  }
  if (failures.length === outcomes.length) {
    throw new Error('Every enabled news source failed during this refresh.')
  }
}

void main().catch((error: unknown) => {
  console.error(
    error instanceof Error
      ? `Scheduled news refresh failed: ${error.message}`
      : 'Scheduled news refresh failed with an unknown error.',
  )
  process.exitCode = 1
})
