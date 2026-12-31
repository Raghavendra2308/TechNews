import { useEffect, useState } from 'react'
import { useAssetUrl } from '../../../shared/hooks/useAssetUrl'
import { useSharedAssets } from '../../../shared/hooks/useSharedAssets'
import { useOfficeEvents } from '../../office-events/hooks/useOfficeEvents'

const ADMIN_EVENT_ROTATION_MS = 30_000

const formatEventDate = (value: string): string => {
  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  }).format(date)
}

const formatEventTime = (value: string): string => {
  const [hour, minute] = value.split(':').map(Number)
  if (Number.isNaN(hour) || Number.isNaN(minute)) return value
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`
}

export function StarKnowledgeCard() {
  const eventsQuery = useOfficeEvents()
  const events = eventsQuery.data ?? []
  const [eventIndex, setEventIndex] = useState(0)

  useEffect(() => {
    setEventIndex(current => (current >= events.length ? 0 : current))
  }, [events.length])

  useEffect(() => {
    if (events.length < 2) return
    const timer = window.setInterval(
      () => setEventIndex(current => (current + 1) % events.length),
      ADMIN_EVENT_ROTATION_MS,
    )
    return () => window.clearInterval(timer)
  }, [events.length])

  const event = events[eventIndex]
  const eventId = event?.id ?? null
  const assets = useSharedAssets('event-image', eventId)
  const { url: eventImageUrl } = useAssetUrl(
    assets.data?.[assets.data.length - 1]?.imageData,
  )
  const eventDate = event?.eventDate ? formatEventDate(event.eventDate) : ''
  const eventTime = event
    ? [event.startTime, event.endTime].filter(Boolean).map(formatEventTime).join(' – ')
    : ''
  const schedule = [eventDate, eventTime].filter(Boolean).join(' · ')

  return (
    <div className="star-knowledge-float">
      <aside className="star-knowledge-card" aria-label={event ? `Office event: ${event.title}` : 'Star Knowledge'}>
        <img
          className="star-knowledge-image"
          src={eventImageUrl ?? '/ai-chip-hero.png'}
          alt={event ? `${event.title} event image` : 'Glowing AI processor on a teal and green circuit board'}
          loading="eager"
        />
        <div className="star-knowledge-glass" aria-hidden="true" />
        <div className="star-knowledge-shade" aria-hidden="true" />
        <img
          className="star-knowledge-brand"
          src="/star-knowledge-logo-official.webp"
          alt="Star Knowledge"
        />
        <div className="star-knowledge-copy">
          <h2>{event?.title ?? 'No upcoming office events'}</h2>
          <span aria-hidden="true" />
          <p className="star-knowledge-description">
            {eventsQuery.isError
              ? 'Published events are temporarily unavailable.'
              : eventsQuery.isPending
                ? 'Loading published events…'
                : event?.description ?? 'Published events will appear here.'}
          </p>
          {schedule && <p className="star-knowledge-schedule">{schedule}</p>}
        </div>
        <div className="star-knowledge-accent-rods" aria-hidden="true">
          <span />
          <span />
        </div>
      </aside>
    </div>
  )
}
