import type { SourceRunRecord } from '../../../shared/database/schema'
import {
  getCollectionRecords,
  listenToCollection,
} from '../../../shared/firebase/cloudStore'
import type { CloudSourceRunRecord } from '../../../shared/firebase/cloudSchema'

const COLLECTION = 'sourceRuns'

export const listCloudSourceRuns = (): Promise<SourceRunRecord[]> =>
  getCollectionRecords<CloudSourceRunRecord>(COLLECTION)

export const subscribeCloudSourceRuns = (
  next: (records: SourceRunRecord[]) => void,
  error: (error: Error) => void,
) =>
  listenToCollection<CloudSourceRunRecord>(
    COLLECTION,
    [],
    next,
    error,
  )
