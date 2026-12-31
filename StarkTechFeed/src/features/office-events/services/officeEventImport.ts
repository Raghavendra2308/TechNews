import {
  buildImportPreview,
  parseWorkbookFile,
  type ImportPreview,
} from '../../../shared/utils/importWorkbook'
import type { AppDatabase } from '../../../shared/database/db'
import { officeEventSchema } from '../schemas/officeEvent.schema'
import type { OfficeEventInput } from '../schemas/officeEvent.schema'
import { listOfficeEventFingerprints } from '../repositories/officeEventRepository'
import {
  computeOfficeEventFingerprint,
  mapImportedEventCategory,
  mapImportedEventStatus,
} from '../schemas/officeEvent.schema'

const REQUIRED_HEADERS = ['title', 'description', 'eventdate'] as const

export const buildOfficeEventImportPreview = async (
  database: AppDatabase,
  file: Blob,
): Promise<ImportPreview<OfficeEventInput>> => {
  const parse = await parseWorkbookFile(file)
  const existing = await listOfficeEventFingerprints(database)
  return buildImportPreview({
    parse,
    requiredHeaders: REQUIRED_HEADERS,
    mapRow: (cells) => ({
      title: cells.title ?? '',
      description: cells.description ?? '',
      eventDate: cells.eventdate?.trim() ? cells.eventdate.trim() : 'INVALID',
      startTime: cells.starttime ?? '',
      endTime: cells.endtime ?? '',
      category: mapImportedEventCategory(cells.category ?? ''),
      status: mapImportedEventStatus(cells.status),
    }),
    schema: officeEventSchema,
    fingerprint: (event) => computeOfficeEventFingerprint(event),
    existingFingerprints: existing,
  })
}

export const buildOfficeEventCloudImportPreview = async (
  file: Blob,
): Promise<ImportPreview<OfficeEventInput>> => {
  const parse = await parseWorkbookFile(file)
  const existing = await import(
    '../repositories/officeEventCloudRepository'
  ).then(({ listOfficeEventFingerprints }) => listOfficeEventFingerprints())
  return buildImportPreview({
    parse,
    requiredHeaders: REQUIRED_HEADERS,
    mapRow: (cells) => ({
      title: cells.title ?? '',
      description: cells.description ?? '',
      eventDate: cells.eventdate?.trim() ? cells.eventdate.trim() : 'INVALID',
      startTime: cells.starttime ?? '',
      endTime: cells.endtime ?? '',
      category: mapImportedEventCategory(cells.category ?? ''),
      status: mapImportedEventStatus(cells.status),
    }),
    schema: officeEventSchema,
    fingerprint: (event) => computeOfficeEventFingerprint(event),
    existingFingerprints: existing,
  })
}

export const normalizePreviewFingerprints = (
  events: OfficeEventInput[],
): OfficeEventInput[] => events
