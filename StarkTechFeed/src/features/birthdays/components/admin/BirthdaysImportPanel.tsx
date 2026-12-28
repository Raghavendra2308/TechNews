import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { appDb } from '../../../../shared/database/db'
import type { ImportPreview } from '../../../../shared/utils/importWorkbook'
import { ImportPreviewTable } from '../../../office-events/components/admin/ImportPreviewTable'
import {
  BIRTHDAYS_QUERY_KEYS,
  createImportedBirthdays,
} from '../../repositories/birthdayRepository'
import type { BirthdayInput } from '../../schemas/birthday.schema'
import { buildBirthdayImportPreview } from '../../services/birthdayImport'

export function BirthdaysImportPanel() {
  const queryClient = useQueryClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<ImportPreview<BirthdayInput> | null>(null)
  const [summary, setSummary] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  return (
    <section className="grid gap-4 rounded-2xl border border-line bg-ink-900/70 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl text-ink-50">Birthday import</h2>
          <p className="text-sm text-ink-400">
            Upload .xlsx or .csv, review the row-level preview, then import the valid rows.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <a
            className="rounded-full border border-line px-4 py-2 text-sm text-ink-200 hover:text-accent"
            href="/birthdays-template.csv"
            download
          >
            Download template
          </a>
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.csv"
            className="hidden"
            onChange={async (changeEvent) => {
              const file = changeEvent.target.files?.[0]
              changeEvent.target.value = ''
              if (!file) return
              setBusy(true)
              setError('')
              setSummary('')
              try {
                setPreview(await buildBirthdayImportPreview(appDb, file))
              } catch {
                setError('The file could not be read.')
              } finally {
                setBusy(false)
              }
            }}
          />
          <button
            type="button"
            className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-ink-950 hover:bg-accent-strong"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
          >
            {busy ? 'Reading…' : 'Choose file'}
          </button>
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200" role="alert">
          {error}
        </p>
      )}
      {summary && (
        <p className="rounded-xl border border-accent/30 bg-accent/10 p-3 text-sm text-accent-soft" role="status">
          {summary}
        </p>
      )}

      {preview && (
        <>
          <ImportPreviewTable preview={preview} labelColumn={(row) => row.name} />
          {preview.valid.length > 0 && (
            <button
              type="button"
              className="justify-self-start rounded-full bg-accent px-5 py-2 text-sm font-semibold text-ink-950 hover:bg-accent-strong"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                setError('')
                try {
                  const created = await createImportedBirthdays(
                    appDb,
                    preview.valid,
                  )
                  setSummary(
                    `Import finished: ${created} record(s) created, ${
                      preview.valid.length - created
                    } already existed.`,
                  )
                  setPreview(null)
                  await queryClient.invalidateQueries({
                    queryKey: BIRTHDAYS_QUERY_KEYS.admin.slice(0, 1),
                  })
                  await queryClient.invalidateQueries({
                    queryKey: BIRTHDAYS_QUERY_KEYS.today.slice(0, 1),
                  })
                } catch {
                  setError('Import failed while writing to the local database.')
                } finally {
                  setBusy(false)
                }
              }}
            >
              Import {preview.valid.length} valid row(s)
            </button>
          )}
        </>
      )}
    </section>
  )
}
