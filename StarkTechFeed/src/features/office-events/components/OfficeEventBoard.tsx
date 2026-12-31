import { useEffect, useState } from 'react'
import { useAssetUrl } from '../../../shared/hooks/useAssetUrl'
import { useSharedAssets } from '../../../shared/hooks/useSharedAssets'
import { EVENT_ROTATION_INTERVAL_MS } from '../../../shared/constants/appConfig'
import { useOfficeEvents } from '../hooks/useOfficeEvents'

const CalIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5}
    className="h-[1em] w-[1em]" aria-hidden="true">
    <rect x="1" y="2" width="14" height="12" rx="2" />
    <path d="M11 0v4M5 0v4M1 7h14" />
  </svg>
)

const ClockIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5}
    className="h-[1em] w-[1em]" aria-hidden="true">
    <circle cx="8" cy="8" r="6" />
    <path d="M8 5v3l2.5 1.5" />
  </svg>
)

const fmtDate = (value: string) => {
  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  }).format(date)
}

const fmtTime = (value: string) => {
  const [hour, minute] = value.split(':').map(Number)
  if (Number.isNaN(hour) || Number.isNaN(minute)) return value
  const period = hour < 12 ? 'AM' : 'PM'
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${period}`
}

function EventImage({ eventId }: { eventId: string }) {
  const assets = useSharedAssets('event-image', eventId)
  const { url } = useAssetUrl(assets.data?.[0]?.imageData)
  if (url) return <img src={url} alt="" className="h-full w-full object-cover" />
  return (
    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0d2b1a] to-[#060c14]" aria-hidden="true">
      <span className="text-xs font-bold tracking-[.18em] text-accent/40">OFFICE EVENT</span>
    </div>
  )
}

export function OfficeEventBoard() {
  const eventsQuery = useOfficeEvents()
  const events = eventsQuery.data ?? []
  const [index, setIndex] = useState(0)

  useEffect(() => {
    setIndex(current => (current >= events.length ? 0 : current))
  }, [events.length])

  useEffect(() => {
    if (events.length < 2) return
    const timer = setInterval(() => setIndex(current => (current + 1) % events.length), EVENT_ROTATION_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [events.length])

  if (eventsQuery.isPending) return null
  if (eventsQuery.isError) {
    return (
      <aside
        className="grid h-full min-h-[120px] place-items-center rounded-2xl border border-red-400/20 bg-ink-900 p-5 text-center text-sm text-red-200"
        role="status"
      >
        Published events are temporarily unavailable.
      </aside>
    )
  }
  if (events.length === 0) return null

  const event = events[index < events.length ? index : 0]
  if (!event) return null
  const dateLabel = event.eventDate ? fmtDate(event.eventDate) : ''
  const timeLabel = [event.startTime, event.endTime].filter(Boolean).map(fmtTime).join(' – ')
  const hasSchedule = Boolean(dateLabel || timeLabel)

  return (
    <aside className="relative h-full min-h-[300px] overflow-hidden rounded-[clamp(18px,1.8vw,30px)] border border-accent/60 bg-ink-900 shadow-[0_18px_60px_rgba(0,0,0,.32),0_0_30px_rgba(34,197,94,.1)]"
      aria-label={`Upcoming office event: ${event.title || 'image post'}`}>
      <div className="absolute inset-0">
        <EventImage eventId={event.id} />
      </div>
      <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/5 to-black/80" aria-hidden="true" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/25 via-transparent to-black/10" aria-hidden="true" />

      <div className="absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3"
        style={{ padding: '2.2vw' }}>
        <img src="/star-knowledge-logo-official.webp" alt="Star Knowledge"
          className="w-auto object-contain object-left drop-shadow-lg"
          style={{ height: '5.5vh', maxWidth: '76%' }} />
        {events.length > 1 && (
          <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-white/20 bg-black/40 px-3 py-2 backdrop-blur-sm" role="tablist" aria-label="Choose event">
            {events.slice(0, 6).map((_, itemIndex) => (
              <button key={itemIndex} type="button" role="tab"
                aria-selected={itemIndex === index}
                aria-label={`Show event ${itemIndex + 1}`}
                onClick={() => setIndex(itemIndex)}
                className={`block rounded-full transition-all ${itemIndex === index ? 'h-2 w-5 bg-accent' : 'h-2 w-2 bg-white/50 hover:bg-white'}`} />
            ))}
          </div>
        )}
      </div>

      <div className="absolute z-10"
        style={{ left: '2.2vw', right: '2.2vw', bottom: hasSchedule ? '12vh' : '5vh' }}>
        {event.title && (
          <>
            <h2 className="max-w-[22ch] font-display text-[clamp(21px,2vw,36px)] font-bold leading-[1.08] tracking-[-.02em] text-white [text-shadow:0_2px_14px_rgba(0,0,0,.8)]">
              {event.title}
            </h2>
            <span className="mt-4 block h-1 w-16 rounded-full bg-accent shadow-[0_0_14px_rgba(34,197,94,.65)]" aria-hidden="true" />
          </>
        )}
      </div>

      {hasSchedule && (
        <div className="absolute inset-x-0 bottom-0 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/15 bg-black/30 text-[clamp(12px,1.05vw,18px)] font-medium text-white/95 backdrop-blur-sm"
          style={{ padding: '2vh 2.2vw' }}>
          {dateLabel && <span className="flex items-center gap-2"><span className="text-accent"><CalIcon /></span>{dateLabel}</span>}
          {dateLabel && timeLabel && <span className="hidden h-4 w-px bg-white/40 sm:block" aria-hidden="true" />}
          {timeLabel && <span className="flex items-center gap-2"><span className="text-accent"><ClockIcon /></span>{timeLabel}</span>}
        </div>
      )}
    </aside>
  )
}
