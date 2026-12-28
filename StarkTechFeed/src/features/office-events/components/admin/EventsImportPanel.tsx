import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { appDb } from '../../../../shared/database/db'
import type { ImportPreview } from '../../../../shared/utils/importWorkbook'
import {
  buildOfficeEventImportPreview,
} from '../../services/officeEventImport'
import {
  createImportedOfficeEvents,
  OFFICE_EVENTS_QUERY_KEYS,
} from '../../repositories/officeEventRepository'
import type { OfficeEventInput } from '../../schemas/officeEvent.schema'
import { ImportPreviewTable } from './ImportPreviewTable'

export function EventsImportPanel() {
  const queryClient = useQueryClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<ImportPreview<OfficeEventInput> | null>(null)
  const [summary, setSummary] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const invalidate = async () => {
    await queryClient.invalidateQueries({
      queryKey: OFFICE_EVENTS_QUERY_KEYS.admin.slice(0, 1),
    })
    await queryClient.invalidateQueries({
      queryKey: OFFICE_EVENTS_QUERY_KEYS.public.slice(0, 1),
    })
  }

  return (
    <section className="grid gap-4 rounded-2xl border border-line bg-ink-900/70 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl text-ink-50">Office events import</h2>
          <p className="text-sm text-ink-400">
            Upload .xlsx or .csv, review the row-level preview, then import the valid rows.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <a
            className="rounded-full border border-line px-4 py-2 text-sm text-ink-200 hover:text-accent"
            href="/office-events-template.csv"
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
                setPreview(await buildOfficeEventImportPreview(appDb, file))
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
          <ImportPreviewTable preview={preview} labelColumn={(event) => event.title} />
          {preview.valid.length > 0 && (
            <button
              type="button"
              className="justify-self-start rounded-full bg-accent px-5 py-2 text-sm font-semibold text-ink-950 hover:bg-accent-strong"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                setError('')
                try {
                  const created = await createImportedOfficeEvents(
                    appDb,
                    preview.valid,
                  )
                  setSummary(
                    `Import finished: ${created} event(s) created, ${
                      preview.valid.length - created
                    } already existed.`,
                  )
                  setPreview(null)
                  await invalidate()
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
