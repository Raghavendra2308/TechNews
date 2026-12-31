import { z } from 'zod'
import { sha256Hex } from '../../../shared/utils/hash'

export const OFFICE_EVENT_CATEGORIES = [
  'Meeting',
  'Celebration',
  'Training',
  'Town Hall',
  'Cultural',
  'Sports',
  'Other',
] as const

export type OfficeEventCategory = (typeof OFFICE_EVENT_CATEGORIES)[number]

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
  return day <= new Date(year, month, 0).getDate()
}

const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Event date must use the YYYY-MM-DD format')
  .refine((value) => isRealCalendarDate(value), {
    message: 'Event date is not a valid calendar date',
  })

const timeString = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must use the HH:MM 24-hour format')

export const officeEventSchema = z
  .object({
    title: z.string().trim().min(1, 'Enter an event title').max(200),
    description: z
      .string()
      .trim()
      .min(1, 'Enter an event description')
      .max(10_000),
    eventDate: dateString.or(z.literal('')),
    startTime: timeString.or(z.literal('')),
    endTime: timeString.or(z.literal('')),
    category: z.enum(OFFICE_EVENT_CATEGORIES),
    status: z.enum(['DRAFT', 'PUBLISHED']),
  })
  .refine(
    (value) => !value.startTime || !value.endTime || value.endTime > value.startTime,
    {
      message: 'End time must be after the start time',
      path: ['endTime'],
    },
  )

export const adminOfficeEventSchema = z
  .object({
    title: z.string().trim().max(200),
    description: z.string().trim().max(4_000),
    eventDate: dateString.or(z.literal('')),
    startTime: timeString.or(z.literal('')),
    endTime: timeString.or(z.literal('')),
    category: z.enum(OFFICE_EVENT_CATEGORIES),
    status: z.enum(['DRAFT', 'PUBLISHED']),
  })
  .refine(
    (value) => !value.startTime || !value.endTime || value.endTime > value.startTime,
    {
      message: 'End time must be after the start time',
      path: ['endTime'],
    },
  )

export type OfficeEventInput = z.infer<typeof officeEventSchema>
export type AdminOfficeEventInput = z.infer<typeof adminOfficeEventSchema>

export const computeOfficeEventFingerprint = (
  event: Pick<
    OfficeEventInput,
    'title' | 'description' | 'eventDate' | 'startTime' | 'endTime'
  >,
): string =>
  sha256Hex(
    [
      event.title.normalize('NFKC').trim().toLowerCase(),
      event.description.normalize('NFKC').trim().toLowerCase(),
      event.eventDate,
      event.startTime,
      event.endTime,
    ].join('\u0000'),
  )

export const mapImportedEventCategory = (value: string): OfficeEventCategory =>
  OFFICE_EVENT_CATEGORIES.find(
    (category) => category.toLowerCase() === value.trim().toLowerCase(),
  ) ?? 'Other'

export const mapImportedEventStatus = (
  value: string | undefined,
): 'DRAFT' | 'PUBLISHED' => {
  if (!value) return 'DRAFT'
  const normalized = value.trim().toUpperCase()
  return normalized === 'PUBLISHED' || normalized === 'PUBLISH' || normalized === 'YES'
    ? 'PUBLISHED'
    : 'DRAFT'
}
