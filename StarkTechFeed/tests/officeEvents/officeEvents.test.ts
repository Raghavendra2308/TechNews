import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
vi.mock('../../src/features/auth/services/firebaseAuthService', () => ({
  requireAdminAuthorization: vi.fn(async () => ({
    uid: 'test-admin',
  })),
}))
import * as XLSX from 'xlsx'
import { createAppDatabase, type AppDatabase } from '../../src/shared/database/db'
import {
  adminOfficeEventSchema,
  officeEventSchema,
} from '../../src/features/office-events/schemas/officeEvent.schema'
import {
  createImportedOfficeEvents,
  createOfficeEvent,
  listAdminEvents,
  listOfficeEventFingerprints,
  listPastEvents,
  listPublishedUpcomingEvents,
  setOfficeEventStatus,
  updateOfficeEvent,
} from '../../src/features/office-events/repositories/officeEventRepository'
import { buildOfficeEventImportPreview } from '../../src/features/office-events/services/officeEventImport'

const dateOffsetKey = (dayOffset: number): string => {
  const date = new Date()
  date.setDate(date.getDate() + dayOffset)
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

const validInput = {
  title: 'Quarterly all hands',
  description: 'Roadmap review',
  eventDate: dateOffsetKey(7),
  startTime: '10:00',
  endTime: '11:30',
  category: 'Town Hall' as const,
  status: 'PUBLISHED' as const,
}

const toBlob = (rows: unknown[][]): Blob => {
  const worksheet = XLSX.utils.aoa_to_sheet(rows)
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Events')
  const buffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

describe('office event schema', () => {
  it('rejects end times before start times and malformed dates', () => {
    expect(
      officeEventSchema.safeParse({
        ...validInput,
        endTime: '09:00',
      }).success,
    ).toBe(false)
    expect(
      officeEventSchema.safeParse({
        ...validInput,
        eventDate: '2026-13-40',
      }).success,
    ).toBe(false)
    expect(
      officeEventSchema.safeParse({
        ...validInput,
        startTime: '25:00',
      }).success,
    ).toBe(false)
    expect(officeEventSchema.safeParse(validInput).success).toBe(true)
  })

  it('allows blank optional admin event fields while keeping imported event details required', () => {
    const imageOnlyEvent = {
      title: '',
      description: '',
      eventDate: '',
      startTime: '',
      endTime: '',
      category: 'Other',
      status: 'PUBLISHED',
    } as const

    expect(adminOfficeEventSchema.safeParse(imageOnlyEvent).success).toBe(true)
    expect(officeEventSchema.safeParse(imageOnlyEvent).success).toBe(false)
  })
})

describe('office event repository', () => {
  let database: AppDatabase

  beforeAll(async () => {
    database = createAppDatabase(`test-office-events-${Date.now()}`)
  })

  afterAll(async () => {
    await database.delete()
  })

  it('creates, updates, publishes and deletes events', async () => {
    const created = await createOfficeEvent(database, {
      ...validInput,
      status: 'DRAFT',
    })
    expect(created.id).toBeDefined()

    const updated = await updateOfficeEvent(database, created.id!, {
      ...validInput,
      title: 'Renamed all hands',
    })
    expect(updated?.title).toBe('Renamed all hands')
    expect(updated?.importFingerprint).not.toBeNull()

    await setOfficeEventStatus(database, created.id!, 'PUBLISHED')
    const upcoming = await listPublishedUpcomingEvents(database)
    expect(upcoming.map((event) => event.id)).toContain(created.id)

    const pastListed = await listPastEvents(database)
    expect(pastListed).toHaveLength(0)

    await database.officeEvents.delete(created.id!)
    expect(await listAdminEvents(database)).toHaveLength(0)
  })

  it('hides draft and past events from the published list', async () => {
    await createOfficeEvent(database, { ...validInput, status: 'DRAFT' })
    await createOfficeEvent(database, {
      ...validInput,
      eventDate: dateOffsetKey(-7),
      title: 'Ancient event',
      status: 'PUBLISHED',
    })

    const upcoming = await listPublishedUpcomingEvents(database)
    expect(upcoming).toHaveLength(0)
    expect(await listPastEvents(database)).toHaveLength(1)
  })

  it('skips duplicate imports using fingerprints', async () => {
    const imported = await createImportedOfficeEvents(database, [
      validInput,
      validInput,
    ])
    expect(imported).toBe(1)
    expect((await listOfficeEventFingerprints(database)).size).toBe(1)
    expect(await listAdminEvents(database)).toHaveLength(3)
  })

})

describe('office event workbook import', () => {
  let database: AppDatabase

  beforeAll(() => {
    database = createAppDatabase(`test-office-import-${Date.now()}`)
  })

  afterAll(async () => {
    await database.delete()
  })

  it('validates rows, flags duplicates and reports errors', async () => {
    const blob = toBlob([
      ['Title', 'Description', 'EventDate', 'StartTime', 'EndTime', 'Category', 'Status'],
      ['Town hall', 'Company update', dateOffsetKey(14), '10:00', '11:00', 'Town Hall', 'PUBLISHED'],
      ['Town hall', 'Company update', dateOffsetKey(14), '10:00', '11:00', 'Town Hall', 'PUBLISHED'],
      ['Bad times', 'Ends before it starts', dateOffsetKey(15), '14:00', '13:00', 'Training', 'DRAFT'],
      ['Missing date', 'No date provided', '', '10:00', '11:00', 'Training', 'DRAFT'],
    ])

    const preview = await buildOfficeEventImportPreview(database, blob)
    expect(preview.valid).toHaveLength(1)
    expect(preview.duplicateCount).toBe(1)
    expect(preview.invalidCount).toBe(2)
    expect(preview.results[3]?.error).toContain('Event date')
  })

  it('reports fatal errors for missing required headers', async () => {
    const blob = toBlob([
      ['Title', 'Description'],
      ['Only title', 'No date column'],
    ])
    const preview = await buildOfficeEventImportPreview(database, blob)
    expect(preview.fatalErrors[0]).toContain('Missing required columns')
    expect(preview.valid).toHaveLength(0)
  })
})
