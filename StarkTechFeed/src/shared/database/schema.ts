export interface NewsArticleRecord {
  id?: number
  title: string
  description: string | null
  url: string
  /** Normalized URL (or `raw:` fallback) used for duplicate prevention. */
  normalizedUrl: string
  /** SHA-256 of normalized title + normalized URL; unique per article. */
  titleHash: string
  image: string | null
  publishedAt: string
  category: string | null
  sourceName: string
  createdAt: string
}

export type OfficeEventStatusValue = 'DRAFT' | 'PUBLISHED'

export interface OfficeEventRecord {
  id?: number
  title: string
  description: string
  /** Local calendar date, `YYYY-MM-DD`. */
  eventDate: string
  startTime: string
  endTime: string
  category: string
  status: OfficeEventStatusValue
  importFingerprint: string | null
  createdAt: string
  updatedAt: string
}

export interface BirthdayRecord {
  id?: number
  name: string
  /** Local calendar date of birth, `YYYY-MM-DD`. */
  dateOfBirth: string
  department: string | null
  designation: string | null
  photoUrl: string | null
  /** IndexedDB cannot index booleans, so active state is stored as 0/1. */
  active: 0 | 1
  importFingerprint: string | null
  createdAt: string
  updatedAt: string
}

export type StoredAssetKind = 'event-image' | 'birthday-photo'

export interface StoredAssetRecord {
  id?: number
  kind: StoredAssetKind
  ownerId: number
  originalName: string
  mimeType: string
  sizeBytes: number
  blob: Blob
  createdAt: string
}

export interface SettingRecord {
  key: string
  /** JSON-encoded value so Dexie stores plain strings. */
  value: string
}

export interface SourceRunRecord {
  sourceName: string
  lastSuccessAt: string | null
  lastError: string | null
  insertedTotal: number
  lastInserted: number
}

export interface QuizQuestionRecord {
  id?: number
  /** Normalized question text used as a stable duplicate key. */
  fingerprint: string
  question: string
  options: string[]
  correctIndex: number
  category: string
  explanation: string | null
  sourceName: string
  sourceUrl: string | null
  fetchedAt: string
  /** Last display time also acts as persistent recent-question history. */
  shownAt: string
}

export const dexieStores = {
  news: '++id, &titleHash, &normalizedUrl, publishedAt, category, sourceName',
  officeEvents: '++id, eventDate, status, importFingerprint, updatedAt',
  birthdays: '++id, dateOfBirth, active, importFingerprint, updatedAt',
  assets: '++id, [kind+ownerId], createdAt',
  settings: 'key',
  sourceRuns: 'sourceName',
  quizQuestions: '++id, &fingerprint, category, shownAt, fetchedAt',
} as const
