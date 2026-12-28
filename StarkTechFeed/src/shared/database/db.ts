import Dexie, { type EntityTable } from 'dexie'
import { dexieStores } from './schema'
import type {
  BirthdayRecord,
  NewsArticleRecord,
  OfficeEventRecord,
  QuizQuestionRecord,
  SettingRecord,
  SourceRunRecord,
  StoredAssetRecord,
} from './schema'

export interface AppDatabase extends Dexie {
  news: EntityTable<NewsArticleRecord, 'id'>
  officeEvents: EntityTable<OfficeEventRecord, 'id'>
  birthdays: EntityTable<BirthdayRecord, 'id'>
  assets: EntityTable<StoredAssetRecord, 'id'>
  settings: EntityTable<SettingRecord, 'key'>
  sourceRuns: EntityTable<SourceRunRecord, 'sourceName'>
  quizQuestions: EntityTable<QuizQuestionRecord, 'id'>
}

const versionOneStores = {
  news: dexieStores.news,
  officeEvents: dexieStores.officeEvents,
  birthdays: dexieStores.birthdays,
  assets: dexieStores.assets,
  settings: dexieStores.settings,
  sourceRuns: dexieStores.sourceRuns,
}

export const createAppDatabase = (name = 'StarKTechFeed'): AppDatabase => {
  const database = new Dexie(name) as unknown as AppDatabase
  database.version(1).stores(versionOneStores)
  database.version(2).stores(dexieStores)
  return database
}

export const appDb = createAppDatabase()
