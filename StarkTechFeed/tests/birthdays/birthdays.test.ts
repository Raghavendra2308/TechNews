import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
vi.mock('../../src/features/auth/services/firebaseAuthService', () => ({
  requireAdminAuthorization: vi.fn(async () => ({
    uid: 'test-admin',
  })),
}))
import * as XLSX from 'xlsx'
import { createAppDatabase, type AppDatabase } from '../../src/shared/database/db'
import { birthdaySchema } from '../../src/features/birthdays/schemas/birthday.schema'
import {
  countActiveBirthdays,
  createBirthday,
  createImportedBirthdays,
  deleteBirthday,
  findBirthdaysOnDate,
  listAdminBirthdays,
  updateBirthday,
} from '../../src/features/birthdays/repositories/birthdayRepository'
import { buildBirthdayImportPreview } from '../../src/features/birthdays/services/birthdayImport'
import type { BirthdayInput } from '../../src/features/birthdays/schemas/birthday.schema'

const input = (
  overrides: Partial<BirthdayInput> = {},
): BirthdayInput => ({
  name: 'Ananya Rao',
  dateOfBirth: '1992-03-18',
  department: 'Engineering',
  designation: 'Senior Software Engineer',
  photoUrl: undefined,
  active: true,
  ...overrides,
})

const toBlob = (rows: unknown[][]): Blob => {
  const worksheet = XLSX.utils.aoa_to_sheet(rows)
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Birthdays')
  const buffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })
  return new Blob([buffer])
}

describe('birthday schema', () => {
  it('validates required fields, dates and photo urls', () => {
    expect(birthdaySchema.safeParse(input()).success).toBe(true)
    expect(
      birthdaySchema.safeParse(input({ dateOfBirth: '1992-02-30' })).success,
    ).toBe(false)
    expect(
      birthdaySchema.safeParse(input({ photoUrl: 'javascript:alert(1)' })).success,
    ).toBe(false)
    expect(
      birthdaySchema.safeParse(input({ name: '   ' })).success,
    ).toBe(false)
  })
})

describe('birthday matching and repository', () => {
  let database: AppDatabase

  beforeAll(async () => {
    database = createAppDatabase(`test-birthdays-${Date.now()}`)
    await createBirthday(database, input())
    await createBirthday(
      database,
      input({ name: 'Vikram Shah', dateOfBirth: '1988-03-18' }),
    )
    await createBirthday(
      database,
      input({ name: 'Later Person', dateOfBirth: '2000-07-04' }),
    )
    await createBirthday(
      database,
      input({ name: 'Inactive Person', dateOfBirth: '1999-03-18', active: false }),
    )
  })

  afterAll(async () => {
    await database.delete()
  })

  it('matches several birthdays on the same local day and ignores inactive ones', async () => {
    const today = await findBirthdaysOnDate(database, '2026-03-18')
    expect(today.map((record) => record.name)).toEqual([
      'Ananya Rao',
      'Vikram Shah',
    ])
    expect(await findBirthdaysOnDate(database, '2026-12-25')).toHaveLength(0)
    expect(await countActiveBirthdays(database)).toBe(3)
  })

  it('updates and deletes records', async () => {
    const records = await listAdminBirthdays(database)
    const target = records.find((record) => record.name === 'Later Person')
    expect(target?.id).toBeDefined()

    const updated = await updateBirthday(database, target!.id!, {
      name: 'Later Person',
      dateOfBirth: '2000-03-18',
      department: 'Delivery',
      designation: 'Technical Lead',
      photoUrl: undefined,
      active: true,
    })
    expect(updated?.dateOfBirth).toBe('2000-03-18')

    const laterBirthday = await findBirthdaysOnDate(database, '2026-03-18')
    expect(laterBirthday.map((record) => record.name)).toContain(
      'Later Person',
    )

    await deleteBirthday(database, target!.id!)
    expect(await countActiveBirthdays(database)).toBe(2)
  })
})

describe('birthday workbook import', () => {
  let database: AppDatabase

  beforeAll(async () => {
    database = createAppDatabase(`test-birthday-import-${Date.now()}`)
  })

  afterAll(async () => {
    await database.delete()
  })

  it('previews rows with duplicates and invalid dates', async () => {
    const blob = toBlob([
      ['Name', 'DateOfBirth', 'Department', 'Designation', 'PhotoURL', 'Active'],
      ['Meera Nair', '1990-05-12', 'QA', 'Test Lead', '', 'yes'],
      ['Meera Nair', '1990-05-12', 'QA', 'Test Lead', '', 'yes'],
      ['Bad Date', '1990-13-45', '', '', '', ''],
    ])

    const preview = await buildBirthdayImportPreview(database, blob)
    expect(preview.valid).toHaveLength(1)
    expect(preview.duplicateCount).toBe(1)
    expect(preview.invalidCount).toBe(1)
    expect(preview.results[2]?.error).toContain('Date of birth')
  })

  it('imports valid rows once and rejects repeated imports', async () => {
    const blob = toBlob([
      ['Name', 'DateOfBirth', 'Department', 'Designation', 'PhotoURL'],
      ['Rahul Menon', '1985-09-09', 'Engineering', 'Architect', ''],
    ])
    const preview = await buildBirthdayImportPreview(database, blob)
    expect(await createImportedBirthdays(database, preview.valid)).toBe(1)
    expect(await createImportedBirthdays(database, preview.valid)).toBe(0)
    expect(await countActiveBirthdays(database)).toBe(1)
  })
})
