import type { AppDatabase } from '../../../shared/database/db'
import type { SourceRunRecord } from '../../../shared/database/schema'

export const listSourceRuns = (database: AppDatabase): Promise<SourceRunRecord[]> =>
  database.sourceRuns.toArray()

export const saveSourceRun = (
  database: AppDatabase,
  record: SourceRunRecord,
): Promise<string> => database.sourceRuns.put(record)
