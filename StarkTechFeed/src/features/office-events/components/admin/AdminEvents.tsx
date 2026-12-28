import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { appDb } from '../../../../shared/database/db'
import type {
  OfficeEventRecord,
  OfficeEventStatusValue,
} from '../../../../shared/database/schema'
import { useAssetUrl } from '../../../../shared/hooks/useAssetUrl'
import {
  addAsset,
  listAssets,
  validateImageFile,
} from '../../../../shared/database/assetsRepository'
import {
  createOfficeEvent,
  deleteOfficeEvent,
  listAdminEvents,
  OFFICE_EVENTS_QUERY_KEYS,
  setOfficeEventStatus,
  updateOfficeEvent,
} from '../../repositories/officeEventRepository'
import type { OfficeEventInput } from '../../schemas/officeEvent.schema'
import { EventForm } from './EventForm'
import { EventsImportPanel } from './EventsImportPanel'

type EventFilter = 'ALL' | OfficeEventStatusValue

const formatDate = (value: string): string => {
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(date)
}

function EventThumbnail({ eventId }: { eventId: number }) {
  const assetsQuery = useQuery({
    queryKey: ['assets', 'event-image', eventId],
    staleTime: Number.POSITIVE_INFINITY,
    queryFn: async () => listAssets(appDb, 'event-image', eventId),
  })
  const { url } = useAssetUrl(assetsQuery.data?.[0]?.id ?? null)
  if (!url) {
    return (
      <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl border border-line bg-ink-850 text-xs font-bold text-ink-400">
        EV
      </div>
    )
  }
  return (
    <img src={url} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
  )
}

export function AdminEvents() {
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState<EventFilter>('ALL')
  const [editing, setEditing] = useState<OfficeEventRecord | null>(null)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [pendingId, setPendingId] = useState<number | null>(null)

  const eventsQuery = useQuery({
    queryKey: OFFICE_EVENTS_QUERY_KEYS.admin,
    queryFn: () => listAdminEvents(appDb),
    staleTime: 30_000,
    retry: false,
  })

  const invalidate = async () => {
    await queryClient.invalidateQueries({
      queryKey: OFFICE_EVENTS_QUERY_KEYS.admin,
    })
    await queryClient.invalidateQueries({
      queryKey: OFFICE_EVENTS_QUERY_KEYS.public,
    })
  }

  const events = eventsQuery.data ?? []
  const visible =
    filter === 'ALL' ? events : events.filter((event) => event.status === filter)
  const todayKey = new Date()
    .toISOString()
    .slice(0, 10)

  const saveEvent = async (input: OfficeEventInput, images: File[]) => {
    setFormError('')
    setNotice('')
    setIsSaving(true)
    try {
      const invalidImage = images.find((image) => validateImageFile(image))
      if (invalidImage) {
        setFormError(validateImageFile(invalidImage) ?? 'Invalid image file')
        return
      }
      const saved = editing?.id
        ? await updateOfficeEvent(appDb, editing.id, input)
        : await createOfficeEvent(appDb, input)
      if (!saved?.id) {
        setFormError('The event could not be saved.')
        return
      }
      for (const image of images) {
        await addAsset(appDb, {
          kind: 'event-image',
          ownerId: saved.id,
          file: image,
        })
      }
      setIsFormOpen(false)
      setEditing(null)
      setNotice(input.status === 'PUBLISHED' ? 'Event published.' : 'Event saved.')
      await invalidate()
    } catch {
      setFormError('The event could not be saved to the local database.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="grid gap-6">
      <section className="grid gap-4 rounded-2xl border border-line bg-ink-900/70 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl text-ink-50">Office events</h1>
            <p className="text-sm text-ink-400">
              Drafts stay private; published events appear on the dashboard.
            </p>
          </div>
          <button
            type="button"
            className="rounded-full bg-accent px-5 py-2 text-sm font-semibold text-ink-950 hover:bg-accent-strong"
            onClick={() => {
              setEditing(null)
              setFormError('')
              setIsFormOpen(true)
            }}
          >
            + Add event
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ['ALL', 'All events'],
              ['DRAFT', 'Drafts'],
              ['PUBLISHED', 'Published'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold transition ${
                filter === value
                  ? 'bg-accent text-ink-950'
                  : 'border border-line bg-ink-850 text-ink-200 hover:text-accent'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {notice && (
          <p className="rounded-xl border border-accent/30 bg-accent/10 p-3 text-sm text-accent-soft" role="status">
            {notice}
          </p>
        )}

        {eventsQuery.isPending ? (
          <p className="text-sm text-ink-400" role="status">Loading events…</p>
        ) : visible.length === 0 ? (
          <p className="rounded-xl border border-line bg-ink-850 p-4 text-sm text-ink-300">
            No events for this filter yet.
          </p>
        ) : (
          <ul className="grid gap-3">
            {visible.map((event) => (
              <li
                key={event.id}
                className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-ink-850 p-4"
              >
                <EventThumbnail eventId={event.id ?? 0} />
                <div className="min-w-[16ch] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-ink-50">{event.title}</h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        event.status === 'PUBLISHED'
                          ? 'bg-accent/15 text-accent'
                          : 'bg-yellow-500/15 text-yellow-200'
                      }`}
                    >
                      {event.status === 'PUBLISHED' ? 'Published' : 'Draft'}
                    </span>
                    {event.eventDate && event.eventDate < todayKey && (
                      <span className="rounded-full bg-ink-800 px-2 py-0.5 text-xs text-ink-400">
                        Past (hidden on dashboard)
                      </span>
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-ink-300">
                    {event.description}
                  </p>
                  <p className="mt-1 text-xs text-ink-400">
                    {[
                      event.eventDate ? formatDate(event.eventDate) : '',
                      [event.startTime, event.endTime].filter(Boolean).join('–'),
                      event.category,
                    ].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="rounded-full border border-line px-3 py-1.5 text-xs text-ink-200 hover:text-accent"
                    onClick={() => {
                      setEditing(event)
                      setFormError('')
                      setIsFormOpen(true)
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="rounded-full border border-line px-3 py-1.5 text-xs text-ink-200 hover:text-accent"
                    disabled={pendingId === event.id}
                    onClick={async () => {
                      setPendingId(event.id ?? null)
                      await setOfficeEventStatus(
                        appDb,
                        event.id ?? 0,
                        event.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED',
                      )
                      setPendingId(null)
                      await invalidate()
                    }}
                  >
                    {event.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    className="rounded-full border border-red-500/40 px-3 py-1.5 text-xs text-red-200 hover:bg-red-500/10"
                    disabled={pendingId === event.id}
                    onClick={async () => {
                      if (!window.confirm(`Delete "${event.title}"?`)) return
                      setPendingId(event.id ?? null)
                      await deleteOfficeEvent(appDb, event.id ?? 0)
                      setPendingId(null)
                      setNotice('Event deleted.')
                      await invalidate()
                    }}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <EventsImportPanel />

      {isFormOpen && (
        <EventForm
          event={editing}
          isSaving={isSaving}
          errorMessage={formError}
          onCancel={() => {
            if (isSaving) return
            setIsFormOpen(false)
            setEditing(null)
          }}
          onSave={saveEvent}
        />
      )}
    </div>
  )
}
