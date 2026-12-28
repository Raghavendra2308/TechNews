import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { appDb } from '../../../shared/database/db'
import { NEWS_RETENTION_MS } from '../../../shared/constants/appConfig'
import {
  countNews,
  deleteAllNews,
  deleteNewsBefore,
} from '../../news/repositories/newsRepository'
import {
  deleteOfficeEvent,
  listPastEvents,
} from '../../office-events/repositories/officeEventRepository'
import { formatAbsoluteTime } from '../../../shared/utils/time'

export function AdminData() {
  const queryClient = useQueryClient()
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const newsCountQuery = useQuery({
    queryKey: ['admin', 'data', 'news-count'],
    queryFn: () => countNews(appDb),
  })
  const pastEventsQuery = useQuery({
    queryKey: ['admin', 'data', 'past-events'],
    queryFn: () => listPastEvents(appDb),
  })

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin', 'data'] })
    await queryClient.invalidateQueries({ queryKey: ['news'] })
  }

  return (
    <div className="grid gap-6">
      <section className="grid gap-2">
        <h1 className="font-display text-3xl text-ink-50">Data management</h1>
        <p className="text-sm text-ink-400">
          Retention removes news older than 72 hours automatically; these
          controls let you run cleanup on demand.
        </p>
      </section>

      {notice && (
        <p className="rounded-xl border border-accent/30 bg-accent/10 p-3 text-sm text-accent-soft" role="status">
          {notice}
        </p>
      )}

      <section className="grid gap-4 rounded-2xl border border-line bg-ink-900/70 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl text-ink-50">News store</h2>
            <p className="text-sm text-ink-400">
              {newsCountQuery.data ?? '…'} stored article(s). Last sync:{' '}
              {formatAbsoluteTime(new Date().toISOString())}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              className="rounded-full border border-line px-4 py-2 text-sm text-ink-200 hover:text-accent"
              onClick={async () => {
                setBusy(true)
                const removed = await deleteNewsBefore(
                  appDb,
                  new Date(Date.now() - NEWS_RETENTION_MS).toISOString(),
                )
                setNotice(`Removed ${removed} article(s) older than 72 hours.`)
                setBusy(false)
                await refresh()
              }}
            >
              Run retention cleanup
            </button>
            <button
              type="button"
              disabled={busy}
              className="rounded-full border border-red-500/40 px-4 py-2 text-sm text-red-200 hover:bg-red-500/10"
              onClick={async () => {
                if (!window.confirm('Delete all locally stored news articles?')) return
                setBusy(true)
                await deleteAllNews(appDb)
                setNotice('Deleted all locally stored news articles.')
                setBusy(false)
                await refresh()
              }}
            >
              Delete all news
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl text-ink-50">Past office events</h2>
            <p className="text-sm text-ink-400">
              {pastEventsQuery.data?.length ?? 0} event(s) dated before today.
            </p>
          </div>
          <button
            type="button"
            disabled={busy || (pastEventsQuery.data?.length ?? 0) === 0}
            className="rounded-full border border-line px-4 py-2 text-sm text-ink-200 hover:text-accent"
            onClick={async () => {
              if (
                !window.confirm(
                  `Delete ${pastEventsQuery.data?.length ?? 0} past event(s), including their images?`,
                )
              ) {
                return
              }
              setBusy(true)
              for (const event of pastEventsQuery.data ?? []) {
                if (event.id !== undefined) {
                  await deleteOfficeEvent(appDb, event.id)
                }
              }
              setNotice('Deleted past office events and their images.')
              setBusy(false)
              await refresh()
            }}
          >
            Delete past events
          </button>
        </div>
      </section>
    </div>
  )
}
