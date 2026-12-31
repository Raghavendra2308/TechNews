import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { OfficeEventStatusValue } from '../../../../shared/database/schema'
import type { CloudOfficeEventRecord } from '../../../../shared/firebase/cloudSchema'
import { useAssetUrl } from '../../../../shared/hooks/useAssetUrl'
import { useSharedAssets } from '../../../../shared/hooks/useSharedAssets'
import { addSharedAsset } from '../../../../shared/firebase/assetsCloudRepository'
import { validateImageFile } from '../../../../shared/database/assetsRepository'
import {
  createOfficeEvent,
  deleteOfficeEvent,
  OFFICE_EVENTS_QUERY_KEYS,
  setOfficeEventStatus,
  updateOfficeEvent,
} from '../../repositories/officeEventCloudRepository'
import { useAdminOfficeEvents } from '../../hooks/useOfficeEvents'
import type { AdminOfficeEventInput } from '../../schemas/officeEvent.schema'
import { EventForm } from './EventForm'
import { EventsImportPanel } from './EventsImportPanel'

type EventFilter = 'ALL' | OfficeEventStatusValue

const formatDate = (value: string): string => {
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(date)
}

function EventThumbnail({ eventId }: { eventId: string }) {
  const assetsQuery = useSharedAssets('event-image', eventId)
  const { url } = useAssetUrl(assetsQuery.data?.[0]?.imageData)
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
  const [editing, setEditing] = useState<CloudOfficeEventRecord | null>(null)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [pendingId, setPendingId] = useState<string | null>(null)

  const eventsQuery = useAdminOfficeEvents()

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
  const counts = {
    all: events.length,
    drafts: events.filter((event) => event.status === 'DRAFT').length,
    published: events.filter((event) => event.status === 'PUBLISHED').length,
    upcoming: events.filter(
      (event) =>
        event.status === 'PUBLISHED' &&
        typeof event.eventDate === 'string' &&
        event.eventDate >= todayKey,
    ).length,
  }

  const saveEvent = async (input: AdminOfficeEventInput, images: File[]) => {
    setFormError('')
    setNotice('')
    setIsSaving(true)
    try {
      if (!editing && images.length === 0) {
        setFormError('Choose at least one event image.')
        return
      }
      const invalidImage = images.find((image) => validateImageFile(image))
      if (invalidImage) {
        setFormError(validateImageFile(invalidImage) ?? 'Invalid image file')
        return
      }
      const saved = editing?.id
        ? await updateOfficeEvent(editing.id, input)
        : await createOfficeEvent(input)
      if (!saved?.id) {
        setFormError('The event could not be saved.')
        return
      }
      setEditing(saved)
      for (const image of images) {
        await addSharedAsset({
          kind: 'event-image',
          ownerId: saved.id,
          file: image,
        })
      }
      setIsFormOpen(false)
      setEditing(null)
      setNotice(input.status === 'PUBLISHED' ? 'Event published.' : 'Event saved.')
      await invalidate()
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'The event could not be saved to the shared store.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="grid gap-7 xl:gap-9">
      <section className="relative overflow-hidden rounded-[28px] border border-cyan-300/10 bg-[linear-gradient(125deg,rgba(8,28,43,.96),rgba(7,18,30,.94)_58%,rgba(9,35,29,.9))] px-6 py-7 shadow-[0_22px_65px_rgba(0,0,0,.24)] sm:px-8 sm:py-9 lg:px-10">
        <div className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full bg-cyan-400/[.08] blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 right-1/4 h-56 w-56 rounded-full bg-emerald-400/[.07] blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold tracking-[.22em] text-accent uppercase">
              Content management
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
              Office events
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-ink-300 sm:text-base">
              Create, schedule, and publish events for your team. Drafts stay
              private; published events appear on the dashboard.
            </p>
          </div>
          <button
            type="button"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-bold text-ink-950 shadow-[0_10px_28px_rgba(34,197,94,.18)] transition hover:-translate-y-0.5 hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            onClick={() => {
              setEditing(null)
              setFormError('')
              setIsFormOpen(true)
            }}
          >
            <span aria-hidden="true">+</span> Create event
          </button>
        </div>
      </section>

      <section
        aria-label="Event totals"
        className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4"
      >
        {[
          {
            label: 'Total events',
            value: counts.all,
            mark: 'EV',
            tint: 'from-cyan-400/20 to-cyan-400/[.02] text-cyan-200',
          },
          {
            label: 'Published',
            value: counts.published,
            mark: '↗',
            tint: 'from-emerald-400/20 to-emerald-400/[.02] text-emerald-200',
          },
          {
            label: 'Drafts',
            value: counts.drafts,
            mark: 'DR',
            tint: 'from-amber-400/20 to-amber-400/[.02] text-amber-100',
          },
          {
            label: 'Upcoming',
            value: counts.upcoming,
            mark: '→',
            tint: 'from-violet-400/20 to-violet-400/[.02] text-violet-200',
          },
        ].map((card) => (
          <article
            key={card.label}
            className="group relative overflow-hidden rounded-2xl border border-white/[.07] bg-[#0a1622]/90 p-5 shadow-[0_14px_38px_rgba(0,0,0,.18)] transition hover:-translate-y-1 hover:border-white/[.13] sm:p-6"
          >
            <div
              className={`pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-br ${card.tint} opacity-60`}
            />
            <div className="relative flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold tracking-[.12em] text-ink-400 uppercase">
                  {card.label}
                </p>
                <p className="mt-4 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
                  {eventsQuery.isPending || eventsQuery.isError
                    ? '—'
                    : card.value}
                </p>
              </div>
              <span
                className={`grid h-11 min-w-11 place-items-center rounded-xl border border-white/[.08] bg-gradient-to-br ${card.tint} text-xs font-extrabold`}
                aria-hidden="true"
              >
                {card.mark}
              </span>
            </div>
          </article>
        ))}
      </section>

      <section className="grid gap-5 rounded-2xl border border-white/[.07] bg-[#0a1622]/90 p-5 shadow-[0_14px_38px_rgba(0,0,0,.18)] sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold tracking-[.2em] text-cyan-300 uppercase">
              Event library
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-white">
              Manage events
            </h2>
          </div>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Filter events by status"
          >
            {(
              [
                ['ALL', 'All events', counts.all],
                ['DRAFT', 'Drafts', counts.drafts],
                ['PUBLISHED', 'Published', counts.published],
              ] as const
            ).map(([value, label, count]) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                className={`inline-flex min-h-9 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  filter === value
                    ? 'bg-accent text-ink-950'
                    : 'border border-white/[.08] bg-white/[.03] text-ink-300 hover:border-white/[.16] hover:bg-white/[.06] hover:text-white'
                }`}
              >
                {label}
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[10px] ${
                    filter === value
                      ? 'bg-ink-950/10'
                      : 'bg-white/[.06] text-ink-400'
                  }`}
                >
                  {eventsQuery.isPending || eventsQuery.isError ? '—' : count}
                </span>
              </button>
            ))}
          </div>
        </div>

        {notice && (
          <p
            className="rounded-xl border border-accent/30 bg-accent/10 p-3 text-sm text-accent-soft"
            role="status"
          >
            {notice}
          </p>
        )}

        {eventsQuery.isPending ? (
          <div
            className="grid min-h-36 place-items-center rounded-2xl border border-white/[.06] bg-[#07111b] text-sm text-ink-400"
            role="status"
          >
            Loading events…
          </div>
        ) : eventsQuery.isError ? (
          <div className="grid gap-3 rounded-2xl border border-red-400/20 bg-red-400/[.04] p-5 sm:flex sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-red-200">
                Events couldn’t be loaded
              </h3>
              <p className="mt-1 text-sm text-ink-400">
                Check your Firebase connection and try again.
              </p>
            </div>
            <button
              type="button"
              className="min-h-10 rounded-xl border border-red-300/20 px-4 text-sm font-semibold text-red-100 transition hover:bg-red-300/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-300"
              onClick={() => void eventsQuery.refetch()}
            >
              Try again
            </button>
          </div>
        ) : visible.length === 0 ? (
          <div className="grid min-h-48 place-items-center rounded-2xl border border-dashed border-white/[.1] bg-[#07111b] px-5 py-8 text-center">
            <div>
              <span
                className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-cyan-300/10 bg-cyan-300/[.06] text-xl text-cyan-200"
                aria-hidden="true"
              >
                +
              </span>
              <h3 className="mt-4 font-semibold text-ink-100">
                {filter === 'ALL'
                  ? 'No events yet'
                  : `No ${filter === 'DRAFT' ? 'draft' : 'published'} events`}
              </h3>
              <p className="mt-1 text-sm text-ink-500">
                {filter === 'ALL'
                  ? 'Create an event to share what’s happening with your team.'
                  : 'Try another filter or create an event in this status.'}
              </p>
              {filter === 'ALL' && (
                <button
                  type="button"
                  className="mt-4 rounded-xl bg-accent px-4 py-2 text-sm font-bold text-ink-950 transition hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  onClick={() => {
                    setEditing(null)
                    setFormError('')
                    setIsFormOpen(true)
                  }}
                >
                  Create your first event
                </button>
              )}
            </div>
          </div>
        ) : (
          <ul className="grid gap-3">
            {visible.map((event) => (
              <li
                key={event.id}
                className="group flex flex-wrap items-center gap-4 rounded-2xl border border-white/[.06] bg-[#07111b] p-4 transition hover:border-cyan-300/15 hover:bg-[#0b1925] sm:p-5"
              >
                <div className="relative">
                  <EventThumbnail eventId={event.id} />
                </div>
                <div className="min-w-[16ch] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-white transition group-hover:text-cyan-50">
                      {event.title || 'Image-only event'}
                    </h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        event.status === 'PUBLISHED'
                          ? 'border border-emerald-300/10 bg-emerald-400/10 text-emerald-200'
                          : 'border border-amber-300/10 bg-amber-400/10 text-amber-100'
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
                  {event.description && (
                    <p className="mt-1 line-clamp-2 text-sm text-ink-300">
                      {event.description}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-ink-400">
                    {[
                      event.eventDate ? formatDate(event.eventDate) : '',
                      [event.startTime, event.endTime].filter(Boolean).join('–'),
                      event.category,
                    ].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:justify-end">
                  <button
                    type="button"
                    className="min-h-9 rounded-xl border border-white/[.08] px-3.5 text-xs font-semibold text-ink-300 transition hover:border-white/[.16] hover:bg-white/[.04] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
                    className="min-h-9 rounded-xl border border-white/[.08] px-3.5 text-xs font-semibold text-ink-300 transition hover:border-cyan-300/20 hover:bg-cyan-300/[.05] hover:text-cyan-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-wait disabled:opacity-50"
                    disabled={pendingId === event.id}
                    onClick={async () => {
                      setPendingId(event.id)
                      setFormError('')
                      try {
                        await setOfficeEventStatus(
                          event.id,
                          event.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED',
                        )
                        await invalidate()
                      } catch (error) {
                        setFormError(
                          error instanceof Error
                            ? error.message
                            : 'The event status could not be updated.',
                        )
                      } finally {
                        setPendingId(null)
                      }
                    }}
                  >
                    {event.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    className="min-h-9 rounded-xl border border-red-400/20 px-3.5 text-xs font-semibold text-red-200 transition hover:border-red-400/35 hover:bg-red-400/[.08] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-300 disabled:cursor-wait disabled:opacity-50"
                    disabled={pendingId === event.id}
                    onClick={async () => {
                      if (
                        !window.confirm(
                          `Delete "${event.title || 'image-only event'}"?`,
                        )
                      ) return
                      setPendingId(event.id)
                      setFormError('')
                      try {
                        await deleteOfficeEvent(event.id)
                        setNotice('Event deleted.')
                        await invalidate()
                      } catch (error) {
                        setFormError(
                          error instanceof Error
                            ? error.message
                            : 'The event could not be deleted.',
                        )
                      } finally {
                        setPendingId(null)
                      }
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
