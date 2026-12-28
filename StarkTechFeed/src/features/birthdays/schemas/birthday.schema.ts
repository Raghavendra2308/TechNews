import { z } from 'zod'
import { sha256Hex } from '../../../shared/utils/hash'
import { isHttpUrl } from '../../../shared/utils/url'

/** Strict calendar check; `new Date()` silently rolls invalid days forward. */
const isRealCalendarDate = (value: string): boolean => {
  const [yearRaw, monthRaw, dayRaw] = value.split('-')
  const year = Number(yearRaw)
  const month = Number(monthRaw)
  const day = Number(dayRaw)
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1
  ) {
    return false
  }
  const daysInMonth = new Date(year, month, 0).getDate()
  return day <= daysInMonth
}

const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must use the YYYY-MM-DD format')
  .refine((value) => isRealCalendarDate(value), {
    message: 'Date of birth is not a valid calendar date',
  })

export const birthdaySchema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(120),
  dateOfBirth: dateString,
  department: z.string().trim().max(120).optional(),
  designation: z.string().trim().max(120).optional(),
  photoUrl: z
    .string()
    .trim()
    .refine((value) => value === '' || isHttpUrl(value), {
      message: 'Photo URL must be an http(s) URL',
    })
    .optional(),
  active: z.boolean(),
})

export type BirthdayInput = z.infer<typeof birthdaySchema>

export const computeBirthdayFingerprint = (
  birthday: Pick<BirthdayInput, 'name' | 'dateOfBirth'>,
): string =>
  sha256Hex(
    `${birthday.name.normalize('NFKC').trim().toLowerCase()}\u0000${birthday.dateOfBirth}`,
  )

export const mapImportedActiveFlag = (value: string | undefined): boolean => {
  if (!value) return true
  const normalized = value.trim().toLowerCase()
  return !(normalized === 'no' || normalized === 'false' || normalized === 'inactive' || normalized === '0')
}
