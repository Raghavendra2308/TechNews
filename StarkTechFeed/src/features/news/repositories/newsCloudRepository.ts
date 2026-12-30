import {
  orderBy,
  where,
  writeBatch,
} from 'firebase/firestore'
import type { QueryConstraint } from 'firebase/firestore'
import type { CloudNewsArticleRecord } from '../../../shared/firebase/cloudSchema'
import { requireCloudAdmin } from '../../../shared/firebase/adminAccess'
import {
  documentRef,
  getCollectionRecords,
  listenToCollection,
  requireFirestore,
} from '../../../shared/firebase/cloudStore'

const COLLECTION = 'news'
const WRITE_BATCH_LIMIT = 450

const chunksOf = <T>(items: readonly T[], size: number): T[][] => {
  const chunks: T[][] = []
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size))
  }
  return chunks
}

const retainedConstraints = (cutoffIso: string): QueryConstraint[] => [
  where('publishedAt', '>=', cutoffIso),
  orderBy('publishedAt', 'desc'),
]

export const listRetainedCloudArticles = (
  cutoffIso: string,
  nowIso: string,
): Promise<CloudNewsArticleRecord[]> =>
  getCollectionRecords<CloudNewsArticleRecord>(COLLECTION, [
    ...retainedConstraints(cutoffIso),
    where('publishedAt', '<=', nowIso),
  ])

export const subscribeRetainedCloudArticles = (
  cutoffIso: string,
  next: (records: CloudNewsArticleRecord[]) => void,
  error: (error: Error) => void,
) =>
  listenToCollection<CloudNewsArticleRecord>(
    COLLECTION,
    retainedConstraints(cutoffIso),
    (records) =>
      next(records.filter((record) => record.publishedAt <= new Date().toISOString())),
    error,
  )

export const countCloudNews = async (): Promise<number> =>
  (await getCollectionRecords<CloudNewsArticleRecord>(COLLECTION)).length

const deleteArticleDocuments = async (
  records: CloudNewsArticleRecord[],
): Promise<number> => {
  const store = requireFirestore()
  let deleted = 0
  for (const chunk of chunksOf(records, WRITE_BATCH_LIMIT)) {
    const batch = writeBatch(store)
    for (const record of chunk) {
      batch.delete(documentRef(COLLECTION, record.id))
    }
    await batch.commit()
    deleted += chunk.length
  }
  return deleted
}

export const deleteAllCloudNews = async (): Promise<void> => {
  await requireCloudAdmin()
  const records = await getCollectionRecords<CloudNewsArticleRecord>(
    COLLECTION,
  )
  await deleteArticleDocuments(records)
}

export const deleteCloudNewsBefore = async (
  cutoffIso: string,
): Promise<number> => {
  await requireCloudAdmin()
  const records = await getCollectionRecords<CloudNewsArticleRecord>(
    COLLECTION,
    [where('publishedAt', '<', cutoffIso)],
  )
  return deleteArticleDocuments(records)
}
