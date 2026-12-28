import type { AppDatabase } from '../../../shared/database/db'
import type {
  OfficeEventRecord,
  OfficeEventStatusValue,
} from '../../../shared/database/schema'
import { deleteAssetsForOwner } from '../../../shared/database/assetsRepository'
import {
  computeOfficeEventFingerprint,
  type OfficeEventInput,
  officeEventSchema,
} from '../schemas/officeEvent.schema'
import { getLocalDateKey } from '../../../shared/utils/time'
import { requireAdminAuthorization } from '../../auth/services/firebaseAuthService'

export const OFFICE_EVENTS_QUERY_KEYS = {
  admin: ['office-events', 'admin'] as const,
  public: ['office-events', 'published'] as const,
}

export const toOfficeEventRecord = (
  input: OfficeEventInput,
  importFingerprint: string | null,
): OfficeEventRecord => {
  const now = new Date().toISOString()
  return {
    title: input.title,
    description: input.description,
    eventDate: input.eventDate,
    startTime: input.startTime,
    endTime: input.endTime,
    category: input.category,
    status: input.status,
    importFingerprint,
    createdAt: now,
    updatedAt: now,
  }
}

export const listAdminEvents = (
  database: AppDatabase,
): Promise<OfficeEventRecord[]> =>
  database.officeEvents.orderBy('updatedAt').reverse().toArray()

export const listPublishedUpcomingEvents = async (
  database: AppDatabase,
): Promise<OfficeEventRecord[]> => {
  const todayKey = getLocalDateKey()
  const events = await database.officeEvents
    .where('status')
    .equals('PUBLISHED')
    .toArray()
  return events
    .filter((record) => !record.eventDate || record.eventDate >= todayKey)
    .sort((left, right) =>
      (left.eventDate || '9999-12-31').localeCompare(right.eventDate || '9999-12-31'),
    )
}

export const listPastEvents = async (
  database: AppDatabase,
): Promise<OfficeEventRecord[]> => {
  const todayKey = getLocalDateKey()
  return database.officeEvents
    .filter((record) => Boolean(record.eventDate) && record.eventDate < todayKey)
    .toArray()
}

export const countEventsByStatus = async (
  database: AppDatabase,
): Promise<{ draft: number; published: number }> => {
  const [draft, published] = await Promise.all([
    database.officeEvents.where('status').equals('DRAFT').count(),
    database.officeEvents.where('status').equals('PUBLISHED').count(),
  ])
  return { draft, published }
}

export const createOfficeEvent = async (
  database: AppDatabase,
  input: OfficeEventInput,
): Promise<OfficeEventRecord> => {
  await requireAdminAuthorization(database)
  const parsed = officeEventSchema.parse(input)
  const record = toOfficeEventRecord(parsed, null)
  const id = await database.officeEvents.add(record)
  return { ...record, id }
}

export const updateOfficeEvent = async (
  database: AppDatabase,
  id: number,
  input: OfficeEventInput,
): Promise<OfficeEventRecord | null> => {
  await requireAdminAuthorization(database)
  const parsed = officeEventSchema.parse(input)
  const existing = await database.officeEvents.get(id)
  if (!existing) return null
  const updated: OfficeEventRecord = {
    ...existing,
    title: parsed.title,
    description: parsed.description,
    eventDate: parsed.eventDate,
    startTime: parsed.startTime,
    endTime: parsed.endTime,
    category: parsed.category,
    status: parsed.status,
    importFingerprint:
      existing.importFingerprint ??
      computeOfficeEventFingerprint(parsed),
    updatedAt: new Date().toISOString(),
  }
  await database.officeEvents.put(updated)
  return updated
}

export const setOfficeEventStatus = async (
  database: AppDatabase,
  id: number,
  status: OfficeEventStatusValue,
): Promise<OfficeEventRecord | null> => {
  await requireAdminAuthorization(database)
  const existing = await database.officeEvents.get(id)
  if (!existing) return null
  const updated: OfficeEventRecord = {
    ...existing,
    status,
    updatedAt: new Date().toISOString(),
  }
  await database.officeEvents.put(updated)
  return updated
}

export const deleteOfficeEvent = async (
  database: AppDatabase,
  id: number,
): Promise<void> => {
  await requireAdminAuthorization(database)
  await deleteAssetsForOwner(database, 'event-image', id)
  await database.officeEvents.delete(id)
}

export const listOfficeEventFingerprints = async (
  database: AppDatabase,
): Promise<Set<string>> => {
  const records = await database.officeEvents
    .filter((record) => record.importFingerprint !== null)
    .toArray()
  return new Set(
    records
      .map((record) => record.importFingerprint)
      .filter((fingerprint): fingerprint is string => Boolean(fingerprint)),
  )
}

export const createImportedOfficeEvents = async (
  database: AppDatabase,
  inputs: OfficeEventInput[],
): Promise<number> => {
  await requireAdminAuthorization(database)
  const existing = await listOfficeEventFingerprints(database)
  const seen = new Set<string>()
  const fresh: OfficeEventRecord[] = []
  for (const input of inputs) {
    const parsed = officeEventSchema.parse(input)
    const record = toOfficeEventRecord(
      parsed,
      computeOfficeEventFingerprint(parsed),
    )
    const fingerprint = record.importFingerprint
    if (fingerprint !== null) {
      if (existing.has(fingerprint) || seen.has(fingerprint)) continue
      seen.add(fingerprint)
    }
    fresh.push(record)
  }
  if (fresh.length === 0) return 0
  await database.officeEvents.bulkAdd(fresh)
  return fresh.length
}
