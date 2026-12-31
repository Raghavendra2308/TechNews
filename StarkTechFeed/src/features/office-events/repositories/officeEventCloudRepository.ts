import {
  addDoc,
  deleteDoc,
  getDoc,
  orderBy,
  setDoc,
  where,
} from 'firebase/firestore'
import { getLocalDateKey } from '../../../shared/utils/time'
import {
  collectionRef,
  documentRef,
  getCollectionRecords,
  listenToCollection,
  recordFromDocument,
  withoutDocumentId,
} from '../../../shared/firebase/cloudStore'
import { requireCloudAdmin } from '../../../shared/firebase/adminAccess'
import type { CloudOfficeEventRecord } from '../../../shared/firebase/cloudSchema'
import { deleteSharedAssetsForOwner } from '../../../shared/firebase/assetsCloudRepository'
import {
  computeOfficeEventFingerprint,
  type AdminOfficeEventInput,
  type OfficeEventInput,
  adminOfficeEventSchema,
  officeEventSchema,
} from '../schemas/officeEvent.schema'
import type { OfficeEventStatusValue } from '../../../shared/database/schema'

const COLLECTION = 'officeEvents'

export const OFFICE_EVENTS_QUERY_KEYS = {
  admin: ['office-events', 'admin'] as const,
  public: ['office-events', 'published'] as const,
}

const orderedEvents = (
  records: CloudOfficeEventRecord[],
): CloudOfficeEventRecord[] =>
  records.sort(
    (left, right) =>
      (left.eventDate || '9999-12-31').localeCompare(
        right.eventDate || '9999-12-31',
      ) || right.updatedAt.localeCompare(left.updatedAt),
  )

export const listAdminEvents = async (): Promise<CloudOfficeEventRecord[]> =>
  getCollectionRecords<CloudOfficeEventRecord>(COLLECTION, [
    orderBy('updatedAt', 'desc'),
  ])

export const subscribeAdminEvents = (
  next: (records: CloudOfficeEventRecord[]) => void,
  error: (error: Error) => void,
) =>
  listenToCollection<CloudOfficeEventRecord>(
    COLLECTION,
    [orderBy('updatedAt', 'desc')],
    next,
    error,
  )

export const listPublishedUpcomingEvents = async (): Promise<
  CloudOfficeEventRecord[]
> => {
  const todayKey = getLocalDateKey()
  const records = await getCollectionRecords<CloudOfficeEventRecord>(
    COLLECTION,
    [where('status', '==', 'PUBLISHED')],
  )
  return orderedEvents(
    records.filter(
      (record) => !record.eventDate || record.eventDate >= todayKey,
    ),
  )
}

export const subscribePublishedUpcomingEvents = (
  next: (records: CloudOfficeEventRecord[]) => void,
  error: (error: Error) => void,
) =>
  listenToCollection<CloudOfficeEventRecord>(
    COLLECTION,
    [where('status', '==', 'PUBLISHED')],
    (records) => {
      const todayKey = getLocalDateKey()
      next(
        orderedEvents(
          records.filter(
            (record) => !record.eventDate || record.eventDate >= todayKey,
          ),
        ),
      )
    },
    error,
  )

export const listPastEvents = async (): Promise<CloudOfficeEventRecord[]> => {
  const todayKey = getLocalDateKey()
  const records = await getCollectionRecords<CloudOfficeEventRecord>(
    COLLECTION,
    [orderBy('eventDate', 'desc')],
  )
  return records.filter(
    (record) => Boolean(record.eventDate) && record.eventDate < todayKey,
  )
}

export const countEventsByStatus = async (): Promise<{
  draft: number
  published: number
}> => {
  const events = await listAdminEvents()
  return {
    draft: events.filter((event) => event.status === 'DRAFT').length,
    published: events.filter((event) => event.status === 'PUBLISHED').length,
  }
}

export const listOfficeEventFingerprints = async (): Promise<Set<string>> => {
  const records = await getCollectionRecords<CloudOfficeEventRecord>(COLLECTION)
  return new Set(
    records
      .map((record) => record.importFingerprint)
      .filter((fingerprint): fingerprint is string => Boolean(fingerprint)),
  )
}

const createRecord = async (
  input: OfficeEventInput,
  importFingerprint: string | null,
): Promise<CloudOfficeEventRecord> => {
  const now = new Date().toISOString()
  const { id } = await addDoc(collectionRef(COLLECTION), {
    ...input,
    importFingerprint,
    createdAt: now,
    updatedAt: now,
  })
  return {
    ...input,
    id,
    importFingerprint,
    createdAt: now,
    updatedAt: now,
  }
}

export const createOfficeEvent = async (
  input: AdminOfficeEventInput,
): Promise<CloudOfficeEventRecord> => {
  await requireCloudAdmin()
  const parsed = adminOfficeEventSchema.parse(input)
  return createRecord(parsed, null)
}

export const updateOfficeEvent = async (
  id: string,
  input: AdminOfficeEventInput,
): Promise<CloudOfficeEventRecord | null> => {
  await requireCloudAdmin()
  const parsed = adminOfficeEventSchema.parse(input)
  const reference = documentRef(COLLECTION, id)
  const snapshot = await getDoc(reference)
  if (!snapshot.exists()) return null
  const existing = recordFromDocument<CloudOfficeEventRecord>(snapshot)
  const updated: CloudOfficeEventRecord = {
    ...existing,
    ...parsed,
    importFingerprint:
      existing.importFingerprint ?? computeOfficeEventFingerprint(parsed),
    updatedAt: new Date().toISOString(),
  }
  await setDoc(reference, withoutDocumentId(updated))
  return updated
}

export const setOfficeEventStatus = async (
  id: string,
  status: OfficeEventStatusValue,
): Promise<CloudOfficeEventRecord | null> => {
  await requireCloudAdmin()
  const reference = documentRef(COLLECTION, id)
  const snapshot = await getDoc(reference)
  if (!snapshot.exists()) return null
  const updated: CloudOfficeEventRecord = {
    ...recordFromDocument<CloudOfficeEventRecord>(snapshot),
    status,
    updatedAt: new Date().toISOString(),
  }
  await setDoc(reference, withoutDocumentId(updated))
  return updated
}

export const deleteOfficeEvent = async (id: string): Promise<void> => {
  await requireCloudAdmin()
  await deleteSharedAssetsForOwner('event-image', id)
  await deleteDoc(documentRef(COLLECTION, id))
}

export const createImportedOfficeEvents = async (
  inputs: OfficeEventInput[],
): Promise<number> => {
  await requireCloudAdmin()
  const existing = await listOfficeEventFingerprints()
  const seen = new Set<string>()
  let created = 0
  for (const input of inputs) {
    const parsed = officeEventSchema.parse(input)
    const fingerprint = computeOfficeEventFingerprint(parsed)
    if (existing.has(fingerprint) || seen.has(fingerprint)) continue
    await createRecord(parsed, fingerprint)
    seen.add(fingerprint)
    created += 1
  }
  return created
}
