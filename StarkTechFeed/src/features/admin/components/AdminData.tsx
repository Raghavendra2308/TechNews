import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  countCloudNews,
  deleteAllCloudNews,
} from '../../news/repositories/newsCloudRepository'
import {
  deleteOfficeEvent,
  listPastEvents,
} from '../../office-events/repositories/officeEventCloudRepository'
import { LocalDataMigration } from './LocalDataMigration'

export function AdminData() {
  const queryClient = useQueryClient()
  const [notice, setNotice] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const newsCountQuery = useQuery({
    queryKey: ['admin', 'data', 'news-count'],
    queryFn: countCloudNews,
  })
  const pastEventsQuery = useQuery({
    queryKey: ['admin', 'data', 'past-events'],
    queryFn: listPastEvents,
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
          The public dashboard reads its live news feed from Cloudflare. These
          are existing Firestore news records and are not used for that feed.
        </p>
      </section>

      {notice && (
        <p className="rounded-xl border border-accent/30 bg-accent/10 p-3 text-sm text-accent-soft" role="status">
          {notice}
        </p>
      )}
      {errorMessage && (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200" role="alert">
          {errorMessage}
        </p>
      )}

      <section className="grid gap-4 rounded-2xl border border-line bg-ink-900/70 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl text-ink-50">Firestore news records</h2>
            <p className="text-sm text-ink-400">
              {newsCountQuery.isPending
                ? 'Loading shared article count…'
                : newsCountQuery.isError
                  ? 'Shared article count is unavailable.'
                  : `${newsCountQuery.data ?? 0} existing Firestore record(s).`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              className="rounded-full border border-red-500/40 px-4 py-2 text-sm text-red-200 hover:bg-red-500/10"
              onClick={async () => {
                if (!window.confirm('Permanently delete every existing Firestore news record, including any admin-created posts? This does not affect the Cloudflare Worker feed.')) return
                setBusy(true)
                setErrorMessage('')
                setNotice('')
                try {
                  await deleteAllCloudNews()
                  setNotice('Deleted all existing Firestore news records.')
                  await refresh()
                } catch (error) {
                  setErrorMessage(
                    error instanceof Error
                      ? error.message
                      : 'Firestore news records could not be deleted.',
                  )
                } finally {
                  setBusy(false)
                }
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
              {pastEventsQuery.isPending
                ? 'Loading past events…'
                : pastEventsQuery.isError
                  ? 'Past events are unavailable.'
                  : `${pastEventsQuery.data?.length ?? 0} event(s) dated before today.`}
            </p>
          </div>
          <button
            type="button"
            disabled={
              busy ||
              pastEventsQuery.isPending ||
              pastEventsQuery.isError ||
              (pastEventsQuery.data?.length ?? 0) === 0
            }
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
              setErrorMessage('')
              setNotice('')
              try {
                for (const event of pastEventsQuery.data ?? []) {
                  await deleteOfficeEvent(event.id)
                }
                setNotice('Deleted past office events and their images.')
                await refresh()
              } catch (error) {
                setErrorMessage(
                  error instanceof Error
                    ? error.message
                    : 'Past office events could not be deleted.',
                )
              } finally {
                setBusy(false)
              }
            }}
          >
            Delete past events
          </button>
        </div>
      </section>

      <LocalDataMigration />
    </div>
  )
}
