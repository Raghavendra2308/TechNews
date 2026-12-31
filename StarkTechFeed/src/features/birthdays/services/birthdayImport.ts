import {
  buildImportPreview,
  parseWorkbookFile,
  type ImportPreview,
} from '../../../shared/utils/importWorkbook'
import type { AppDatabase } from '../../../shared/database/db'
import {
  birthdaySchema,
  computeBirthdayFingerprint,
  mapImportedActiveFlag,
  type BirthdayInput,
} from '../schemas/birthday.schema'
import { listBirthdayFingerprints } from '../repositories/birthdayRepository'

const REQUIRED_HEADERS = ['name', 'dateofbirth'] as const

export const buildBirthdayImportPreview = async (
  database: AppDatabase,
  file: Blob,
): Promise<ImportPreview<BirthdayInput>> => {
  const parse = await parseWorkbookFile(file)
  const existing = await listBirthdayFingerprints(database)
  return buildImportPreview({
    parse,
    requiredHeaders: REQUIRED_HEADERS,
    mapRow: (cells) => ({
      name: cells.name ?? '',
      dateOfBirth: cells.dateofbirth ?? '',
      department: cells.department || undefined,
      designation: cells.designation || undefined,
      photoUrl: cells.photourl || '',
      active: mapImportedActiveFlag(cells.active ?? cells.status),
    }),
    schema: birthdaySchema,
    fingerprint: (birthday) => computeBirthdayFingerprint(birthday),
    existingFingerprints: existing,
  })
}

export const buildBirthdayCloudImportPreview = async (
  file: Blob,
): Promise<ImportPreview<BirthdayInput>> => {
  const parse = await parseWorkbookFile(file)
  const { listBirthdayFingerprints } =
    await import('../repositories/birthdayCloudRepository')
  const existing = await listBirthdayFingerprints()
  return buildImportPreview({
    parse,
    requiredHeaders: REQUIRED_HEADERS,
    mapRow: (cells) => ({
      name: cells.name ?? '',
      dateOfBirth: cells.dateofbirth ?? '',
      department: cells.department || undefined,
      designation: cells.designation || undefined,
      photoUrl: cells.photourl || '',
      active: mapImportedActiveFlag(cells.active ?? cells.status),
    }),
    schema: birthdaySchema,
    fingerprint: (birthday) => computeBirthdayFingerprint(birthday),
    existingFingerprints: existing,
  })
}
