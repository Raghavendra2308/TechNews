import * as XLSX from 'xlsx'
import type { ZodType } from 'zod'
import { MAX_IMPORT_FILE_BYTES, MAX_IMPORT_ROWS } from '../constants/appConfig'

export interface WorkbookParseResult {
  headers: string[]
  rows: Array<{ rowNumber: number; cells: Record<string, string> }>
  fatalErrors: string[]
}

export interface ImportRowResult<T> {
  rowNumber: number
  status: 'valid' | 'invalid' | 'duplicate'
  data: T | null
  error: string | null
}

export interface ImportPreview<T> {
  results: ImportRowResult<T>[]
  valid: T[]
  invalidCount: number
  duplicateCount: number
  fatalErrors: string[]
}

const normalizeHeader = (value: unknown): string =>
  typeof value === 'string'
    ? value.trim().toLowerCase().replace(/[\s_-]/g, '')
    : ''

const cellToString = (value: unknown): string => {
  if (value === null || value === undefined) return ''
  if (value instanceof Date) {
    const year = value.getFullYear()
    const month = `${value.getMonth() + 1}`.padStart(2, '0')
    const day = `${value.getDate()}`.padStart(2, '0')
    return `${year}-${month}-${day}`
  }
  return String(value).trim()
}

const readSheetRows = (workbook: XLSX.WorkBook): unknown[][] => {
  const sheetName = workbook.SheetNames[0]
  if (!sheetName) return []
  const sheet = workbook.Sheets[sheetName]
  return XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: false,
    defval: null,
  })
}

export const parseWorkbookFile = async (
  file: Blob,
): Promise<WorkbookParseResult> => {
  if (file.size > MAX_IMPORT_FILE_BYTES) {
    return {
      headers: [],
      rows: [],
      fatalErrors: ['Import files must be 5 MB or smaller.'],
    }
  }

  try {
    const buffer = await file.arrayBuffer()
    const workbook = XLSX.read(buffer, { type: 'array' })
    const sheetRows = readSheetRows(workbook)
    if (sheetRows.length === 0) {
      return { headers: [], rows: [], fatalErrors: ['The file is empty.'] }
    }
    if (sheetRows.length > MAX_IMPORT_ROWS + 1) {
      return {
        headers: [],
        rows: [],
        fatalErrors: [`Import at most ${MAX_IMPORT_ROWS} rows at a time.`],
      }
    }

    const headerRow = sheetRows[0] ?? []
    const headers = headerRow.map(normalizeHeader)
    const columns = new Map<string, number>()
    const duplicateHeaders = new Set<string>()
    headers.forEach((header, index) => {
      if (!header) return
      if (columns.has(header)) duplicateHeaders.add(header)
      columns.set(header, index)
    })

    if (duplicateHeaders.size > 0) {
      return {
        headers,
        rows: [],
        fatalErrors: ['Column headers must be unique.'],
      }
    }

    const rows = sheetRows.slice(1).map((row, index) => {
      const cells: Record<string, string> = {}
      for (const [header, columnIndex] of columns.entries()) {
        cells[header] = cellToString(row[columnIndex])
      }
      const isEmpty = Object.values(cells).every((value) => value === '')
      return { rowNumber: index + 2, cells, isEmpty }
    })

    return {
      headers,
      rows: rows.filter((row) => !row.isEmpty),
      fatalErrors: [],
    }
  } catch {
    return {
      headers: [],
      rows: [],
      fatalErrors: ['The uploaded file is not a valid .xlsx or .csv workbook.'],
    }
  }
}

export const buildImportPreview = <T>(options: {
  parse: WorkbookParseResult
  requiredHeaders: readonly string[]
  mapRow: (cells: Record<string, string>) => unknown
  schema: ZodType<T>
  fingerprint: (data: T) => string
  existingFingerprints: ReadonlySet<string>
}): ImportPreview<T> => {
  const missingHeaders = options.requiredHeaders.filter(
    (header) => !options.parse.headers.includes(header),
  )
  if (options.parse.fatalErrors.length > 0 || missingHeaders.length > 0) {
    const fatalErrors = [...options.parse.fatalErrors]
    if (missingHeaders.length > 0) {
      fatalErrors.push(
        `Missing required columns: ${missingHeaders.join(', ')}.`,
      )
    }
    return {
      results: [],
      valid: [],
      invalidCount: 0,
      duplicateCount: 0,
      fatalErrors,
    }
  }

  const results: ImportRowResult<T>[] = []
  const valid: T[] = []
  const seenFingerprints = new Set<string>()
  let invalidCount = 0
  let duplicateCount = 0

  for (const row of options.parse.rows) {
    const parsed = options.schema.safeParse(options.mapRow(row.cells))
    if (!parsed.success) {
      invalidCount += 1
      results.push({
        rowNumber: row.rowNumber,
        status: 'invalid',
        data: null,
        error:
          parsed.error.issues[0]?.message ?? 'The row contains invalid data.',
      })
      continue
    }

    const fingerprint = options.fingerprint(parsed.data)
    if (
      options.existingFingerprints.has(fingerprint) ||
      seenFingerprints.has(fingerprint)
    ) {
      duplicateCount += 1
      results.push({
        rowNumber: row.rowNumber,
        status: 'duplicate',
        data: parsed.data,
        error: 'A matching record already exists.',
      })
      continue
    }

    seenFingerprints.add(fingerprint)
    valid.push(parsed.data)
    results.push({
      rowNumber: row.rowNumber,
      status: 'valid',
      data: parsed.data,
      error: null,
    })
  }

  return { results, valid, invalidCount, duplicateCount, fatalErrors: [] }
}
