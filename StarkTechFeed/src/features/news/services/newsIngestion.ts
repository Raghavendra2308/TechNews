import { NEWS_RETENTION_MS } from '../../../shared/constants/appConfig'
import type { AppDatabase } from '../../../shared/database/db'
import type { NewsArticleRecord } from '../../../shared/database/schema'
import { normalizeArticleUrl } from '../../../shared/utils/url'
import {
  categorizeNews,
  isLayoffNews,
  isTechRelatedCategory,
} from '../utils/categorization'
import { detectEnglishLanguage } from '../utils/languageDetection'
import { createArticleIdentityHash } from '../utils/identity'
import { selectNewsImage } from '../utils/imageSelection'
import { isUsableArticleTitle } from '../utils/titleValidation'
import { externalArticleSchema } from '../schemas/article.schema'
import {
  getExistingArticleKeys,
  insertArticles,
  deleteNewsBefore,
} from '../repositories/newsRepository'
import { saveSourceRun } from '../repositories/sourceRunsRepository'
import {
  createSourceFetchers,
  type RawArticleInput,
  type SourceFetcher,
} from './sourceFetchers'
import type { NewsSourceConfig } from '../../../shared/constants/newsSources'
import { fetchableNewsSources } from '../../../shared/constants/newsSources'

export interface SourceSyncOutcome {
  source: string
  success: boolean
  fetched: number
  inserted: number
  error: string | null
}

export interface IngestionSummary {
  startedAt: string
  outcomes: SourceSyncOutcome[]
  insertedTotal: number
  remainingAfterCleanup: number
}

const SOURCE_CONCURRENCY = 5

interface PreparedArticle {
  record: NewsArticleRecord
  titleHash: string
  normalizedUrl: string
}

const prepareArticle = (
  raw: RawArticleInput,
  now: Date,
): PreparedArticle | null => {
  const parsed = externalArticleSchema.safeParse({
    ...raw,
    image: raw.image ?? null,
    publishedAt: raw.publishedAt ?? '',
  })
  if (!parsed.success) return null

  const article = parsed.data
  const publishedAt = new Date(article.publishedAt)
  if (Number.isNaN(publishedAt.getTime())) return null

  const cutoff = now.getTime() - NEWS_RETENTION_MS
  if (
    publishedAt.getTime() < cutoff ||
    publishedAt.getTime() > now.getTime() + 5 * 60_000
  ) {
    return null
  }

  const normalized = normalizeArticleUrl(article.url)
  const normalizedUrl = normalized ?? `raw:${article.url}`
  const titleHash = createArticleIdentityHash(article.title, normalizedUrl)
  const category = categorizeNews(article.title, article.description)
  if (!isTechRelatedCategory(category)) return null

  return {
    titleHash,
    normalizedUrl,
    record: {
      title: article.title,
      description: article.description,
      url: article.url,
      normalizedUrl,
      titleHash,
      image: selectNewsImage(
        article.image,
        category,
        `${normalizedUrl}:${article.title}`,
      ),
      publishedAt: publishedAt.toISOString(),
      category,
      sourceName: article.sourceName,
      createdAt: now.toISOString(),
    },
  }
}

export const prepareIngestionBatch = (
  rawArticles: readonly RawArticleInput[],
  now: Date,
  existingKeys: { titleHashes: Set<string>; normalizedUrls: Set<string> },
): NewsArticleRecord[] => {
  const seenHashes = new Set<string>()
  const seenUrls = new Set<string>()
  const prepared: NewsArticleRecord[] = []

  for (const raw of rawArticles) {
    if (!isUsableArticleTitle(raw.title)) continue
    if (isLayoffNews(raw.title, raw.description)) continue
    if (!detectEnglishLanguage(raw.title, raw.description)) continue

    const candidate = prepareArticle(raw, now)
    if (!candidate) continue
    if (
      seenHashes.has(candidate.titleHash) ||
      existingKeys.titleHashes.has(candidate.titleHash) ||
      seenUrls.has(candidate.normalizedUrl) ||
      existingKeys.normalizedUrls.has(candidate.normalizedUrl)
    ) {
      continue
    }

    seenHashes.add(candidate.titleHash)
    seenUrls.add(candidate.normalizedUrl)
    prepared.push(candidate.record)
  }

  return prepared
}

export const runNewsIngestion = async (
  database: AppDatabase,
  options: {
    sources?: readonly NewsSourceConfig[]
    fetchers?: ReadonlyMap<string, SourceFetcher>
    now?: Date
  } = {},
): Promise<IngestionSummary> => {
  const now = options.now ?? new Date()
  const sources = options.sources ?? fetchableNewsSources
  const fetchers =
    options.fetchers ??
    new Map(
      createSourceFetchers(sources).map(({ source, fetcher }) => [
        source.name,
        fetcher,
      ]),
    )

  const outcomes: SourceSyncOutcome[] = []
  const collected: RawArticleInput[] = []

  let nextIndex = 0
  const worker = async (): Promise<void> => {
    while (nextIndex < sources.length) {
      const source = sources[nextIndex]
      nextIndex += 1
      try {
        const fetcher = fetchers.get(source.name)
        if (!fetcher) throw new Error('No fetcher configured for the source')
        const articles = await fetcher()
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
            error instanceof Error
              ? error.message
              : 'The source request failed',
        })
      }
    }
  }

  await Promise.all(
    Array.from(
      { length: Math.min(SOURCE_CONCURRENCY, sources.length) },
      () => worker(),
    ),
  )

  const candidateKeys = collected.flatMap((raw) => {
    const normalized = normalizeArticleUrl(raw.url)
    const normalizedUrl = normalized ?? `raw:${raw.url}`
    return [createArticleIdentityHash(raw.title, normalizedUrl)]
  })
  const candidateUrls = collected.map((raw) => {
    const normalized = normalizeArticleUrl(raw.url)
    return normalized ?? `raw:${raw.url}`
  })
  const existingKeys = await getExistingArticleKeys(
    database,
    candidateKeys,
    candidateUrls,
  )

  const records = prepareIngestionBatch(collected, now, existingKeys)
  const insertedTotal = await insertArticles(database, records)

  const cutoffIso = new Date(now.getTime() - NEWS_RETENTION_MS).toISOString()
  await deleteNewsBefore(database, cutoffIso)

  for (const outcome of outcomes) {
    const insertedForSource = records.filter(
      (record) => record.sourceName === outcome.source,
    ).length
    const previous = await database.sourceRuns.get(outcome.source)
    await saveSourceRun(database, {
      sourceName: outcome.source,
      lastSuccessAt: outcome.success ? now.toISOString() : previous?.lastSuccessAt ?? null,
      lastError: outcome.error,
      insertedTotal:
        (previous?.insertedTotal ?? 0) + insertedForSource,
      lastInserted: insertedForSource,
    })
    outcome.inserted = insertedForSource
  }

  return {
    startedAt: now.toISOString(),
    outcomes,
    insertedTotal,
    remainingAfterCleanup: await database.news.count(),
  }
}
