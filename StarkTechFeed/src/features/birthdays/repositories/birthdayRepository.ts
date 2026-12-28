import type { AppDatabase } from '../../../shared/database/db'
import type { BirthdayRecord } from '../../../shared/database/schema'
import { deleteAssetsForOwner } from '../../../shared/database/assetsRepository'
import {
  computeBirthdayFingerprint,
  type BirthdayInput,
} from '../schemas/birthday.schema'
import { getLocalDateKey } from '../../../shared/utils/time'
import { requireAdminAuthorization } from '../../auth/services/firebaseAuthService'
import { birthdaySchema } from '../schemas/birthday.schema'

export const BIRTHDAYS_QUERY_KEYS = {
  admin: ['birthdays', 'admin'] as const,
  today: ['birthdays', 'today'] as const,
}

const toRecord = (
  input: BirthdayInput,
  importFingerprint: string | null,
): BirthdayRecord => {
  const now = new Date().toISOString()
  return {
    name: input.name,
    dateOfBirth: input.dateOfBirth,
    department: input.department?.trim() || null,
    designation: input.designation?.trim() || null,
    photoUrl: input.photoUrl ?? null,
    active: input.active ? 1 : 0,
    importFingerprint,
    createdAt: now,
    updatedAt: now,
  }
}

export const listAdminBirthdays = (
  database: AppDatabase,
): Promise<BirthdayRecord[]> =>
  database.birthdays.orderBy('updatedAt').reverse().toArray()

export const listActiveBirthdays = (
  database: AppDatabase,
): Promise<BirthdayRecord[]> =>
  database.birthdays.where('active').equals(1).toArray()

export const countActiveBirthdays = (
  database: AppDatabase,
): Promise<number> =>
  database.birthdays.where('active').equals(1).count()

/** Month/day comparison in the viewer's local timezone. */
export const findBirthdaysOnDate = async (
  database: AppDatabase,
  dayKey: string,
): Promise<BirthdayRecord[]> => {
  const monthDay = dayKey.slice(5)
  const active = await listActiveBirthdays(database)
  return active
    .filter((record) => record.dateOfBirth.slice(5) === monthDay)
    .sort((left, right) => left.name.localeCompare(right.name))
}

export const findBirthdaysToday = (
  database: AppDatabase,
): Promise<BirthdayRecord[]> =>
  findBirthdaysOnDate(database, getLocalDateKey())

export const createBirthday = async (
  database: AppDatabase,
  input: BirthdayInput,
): Promise<BirthdayRecord> => {
  await requireAdminAuthorization(database)
  const parsed = birthdaySchema.parse(input)
  const record = toRecord(parsed, null)
  const id = await database.birthdays.add(record)
  return { ...record, id }
}

export const updateBirthday = async (
  database: AppDatabase,
  id: number,
  input: BirthdayInput,
): Promise<BirthdayRecord | null> => {
  await requireAdminAuthorization(database)
  const parsed = birthdaySchema.parse(input)
  const existing = await database.birthdays.get(id)
  if (!existing) return null
  const updated: BirthdayRecord = {
    ...existing,
    name: parsed.name,
    dateOfBirth: parsed.dateOfBirth,
    department: parsed.department?.trim() || null,
    designation: parsed.designation?.trim() || null,
    photoUrl: parsed.photoUrl?.trim() || null,
    active: parsed.active ? 1 : 0,
    updatedAt: new Date().toISOString(),
  }
  await database.birthdays.put(updated)
  return updated
}

export const deleteBirthday = async (
  database: AppDatabase,
  id: number,
): Promise<void> => {
  await requireAdminAuthorization(database)
  await deleteAssetsForOwner(database, 'birthday-photo', id)
  await database.birthdays.delete(id)
}

export const listBirthdayFingerprints = async (
  database: AppDatabase,
): Promise<Set<string>> => {
  const records = await database.birthdays
    .filter((record) => record.importFingerprint !== null)
    .toArray()
  return new Set(
    records
      .map((record) => record.importFingerprint)
      .filter((fingerprint): fingerprint is string => Boolean(fingerprint)),
  )
}

export const createImportedBirthdays = async (
  database: AppDatabase,
  inputs: BirthdayInput[],
): Promise<number> => {
  await requireAdminAuthorization(database)
  const existing = await listBirthdayFingerprints(database)
  const seen = new Set<string>()
  const records = inputs
    .map((input) => {
      const parsed = birthdaySchema.parse(input)
      return toRecord(parsed, computeBirthdayFingerprint(parsed))
    })
    .filter((record) => {
      const fingerprint = record.importFingerprint
      if (fingerprint === null) return true
      if (existing.has(fingerprint) || seen.has(fingerprint)) return false
      seen.add(fingerprint)
      return true
    })
  if (records.length === 0) return 0
  await database.birthdays.bulkAdd(records)
  return records.length
}
