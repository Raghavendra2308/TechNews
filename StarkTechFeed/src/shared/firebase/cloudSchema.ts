import type {
  BirthdayRecord,
  NewsArticleRecord,
  OfficeEventRecord,
  SourceRunRecord,
  StoredAssetKind,
} from '../database/schema'

export type CloudNewsArticleRecord = Omit<NewsArticleRecord, 'id'> & {
  id: string
}

export type CloudOfficeEventRecord = Omit<OfficeEventRecord, 'id'> & {
  id: string
}

export type CloudBirthdayRecord = Omit<BirthdayRecord, 'id'> & {
  id: string
}

export interface CloudAssetRecord {
  id: string
  kind: StoredAssetKind
  ownerId: string
  originalName: string
  mimeType: string
  sizeBytes: number
  imageData?: string
  createdAt: string
}

export interface CloudSourceRunRecord extends SourceRunRecord {}

export interface CloudSettingRecord {
  key: string
  value: unknown
}
