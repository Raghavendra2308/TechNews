import {
  addDoc,
  deleteDoc,
  getDoc,
  orderBy,
  setDoc,
  where,
} from 'firebase/firestore'
import {
  collectionRef,
  documentRef,
  getCollectionRecords,
  listenToCollection,
  recordFromDocument,
  withoutDocumentId,
} from '../../../shared/firebase/cloudStore'
import { requireCloudAdmin } from '../../../shared/firebase/adminAccess'
import type { CloudBirthdayRecord } from '../../../shared/firebase/cloudSchema'
import { deleteSharedAssetsForOwner } from '../../../shared/firebase/assetsCloudRepository'
import { getLocalDateKey } from '../../../shared/utils/time'
import {
  birthdaySchema,
  computeBirthdayFingerprint,
  type BirthdayInput,
} from '../schemas/birthday.schema'

const COLLECTION = 'birthdays'

export const BIRTHDAYS_QUERY_KEYS = {
  admin: ['birthdays', 'admin'] as const,
  today: ['birthdays', 'today'] as const,
}

export const listAdminBirthdays = (): Promise<CloudBirthdayRecord[]> =>
  getCollectionRecords<CloudBirthdayRecord>(COLLECTION, [
    orderBy('updatedAt', 'desc'),
  ])

export const subscribeAdminBirthdays = (
  next: (records: CloudBirthdayRecord[]) => void,
  error: (error: Error) => void,
) =>
  listenToCollection<CloudBirthdayRecord>(
    COLLECTION,
    [orderBy('updatedAt', 'desc')],
    next,
    error,
  )

export const listActiveBirthdays = (): Promise<CloudBirthdayRecord[]> =>
  getCollectionRecords<CloudBirthdayRecord>(COLLECTION, [
    where('active', '==', 1),
  ])

export const countActiveBirthdays = async (): Promise<number> =>
  (await listActiveBirthdays()).length

export const findBirthdaysOnDate = async (
  dayKey: string,
): Promise<CloudBirthdayRecord[]> => {
  const monthDay = dayKey.slice(5)
  const active = await listActiveBirthdays()
  return active
    .filter((record) => record.dateOfBirth.slice(5) === monthDay)
    .sort((left, right) => left.name.localeCompare(right.name))
}

export const subscribeBirthdaysOnDate = (
  dayKey: string,
  next: (records: CloudBirthdayRecord[]) => void,
  error: (error: Error) => void,
) => {
  const monthDay = dayKey.slice(5)
  return listenToCollection<CloudBirthdayRecord>(
    COLLECTION,
    [where('active', '==', 1)],
    (records) =>
      next(
        records
          .filter((record) => record.dateOfBirth.slice(5) === monthDay)
          .sort((left, right) => left.name.localeCompare(right.name)),
      ),
    error,
  )
}

export const findBirthdaysToday = (): Promise<CloudBirthdayRecord[]> =>
  findBirthdaysOnDate(getLocalDateKey())

export const listBirthdayFingerprints = async (): Promise<Set<string>> => {
  const records = await getCollectionRecords<CloudBirthdayRecord>(COLLECTION)
  return new Set(
    records
      .map((record) => record.importFingerprint)
      .filter((fingerprint): fingerprint is string => Boolean(fingerprint)),
  )
}

const toCloudRecord = (
  input: BirthdayInput,
  importFingerprint: string | null,
): Omit<CloudBirthdayRecord, 'id'> => {
  const now = new Date().toISOString()
  return {
    name: input.name,
    dateOfBirth: input.dateOfBirth,
    department: input.department?.trim() || null,
    designation: input.designation?.trim() || null,
    photoUrl: input.photoUrl?.trim() || null,
    active: input.active ? 1 : 0,
    importFingerprint,
    createdAt: now,
    updatedAt: now,
  }
}

export const createBirthday = async (
  input: BirthdayInput,
): Promise<CloudBirthdayRecord> => {
  await requireCloudAdmin()
  const parsed = birthdaySchema.parse(input)
  const record = toCloudRecord(parsed, null)
  const { id } = await addDoc(collectionRef(COLLECTION), record)
  return { ...record, id }
}

export const updateBirthday = async (
  id: string,
  input: BirthdayInput,
): Promise<CloudBirthdayRecord | null> => {
  await requireCloudAdmin()
  const parsed = birthdaySchema.parse(input)
  const reference = documentRef(COLLECTION, id)
  const snapshot = await getDoc(reference)
  if (!snapshot.exists()) return null
  const existing = recordFromDocument<CloudBirthdayRecord>(snapshot)
  const updated: CloudBirthdayRecord = {
    ...existing,
    ...toCloudRecord(parsed, existing.importFingerprint),
    createdAt: existing.createdAt,
  }
  await setDoc(reference, withoutDocumentId(updated))
  return updated
}

export const deleteBirthday = async (id: string): Promise<void> => {
  await requireCloudAdmin()
  await deleteSharedAssetsForOwner('birthday-photo', id)
  await deleteDoc(documentRef(COLLECTION, id))
}

export const createImportedBirthdays = async (
  inputs: BirthdayInput[],
): Promise<number> => {
  await requireCloudAdmin()
  const existing = await listBirthdayFingerprints()
  const seen = new Set<string>()
  let created = 0
  for (const input of inputs) {
    const parsed = birthdaySchema.parse(input)
    const fingerprint = computeBirthdayFingerprint(parsed)
    if (existing.has(fingerprint) || seen.has(fingerprint)) continue
    const record = toCloudRecord(parsed, fingerprint)
    await addDoc(collectionRef(COLLECTION), record)
    seen.add(fingerprint)
    created += 1
  }
  return created
}
