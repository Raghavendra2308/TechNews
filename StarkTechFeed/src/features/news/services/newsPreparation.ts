import { NEWS_RETENTION_MS } from '../../../shared/constants/appConfig'
import type { NewsArticleRecord } from '../../../shared/database/schema'
import { normalizeArticleUrl } from '../../../shared/utils/url'
import { externalArticleSchema } from '../schemas/article.schema'
import { categorizeNews, isLayoffNews, isTechRelatedCategory } from '../utils/categorization'
import { detectEnglishLanguage } from '../utils/languageDetection'
import { createArticleIdentityHash } from '../utils/identity'
import { selectNewsImage } from '../utils/imageSelection'
import { isUsableArticleTitle } from '../utils/titleValidation'
import type { RawArticleInput } from './sourceFetchers'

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
