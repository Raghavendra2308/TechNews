import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchPublishedOfficeEvents,
  getOfficeEventImageUrl,
  isOfficeEventCurrentOrUpcoming,
  type PublicOfficeEvent,
} from "../../admin/eventApi";
import { API_BASE_URL } from "../../newsApi";

export const OFFICE_EVENTS_QUERY_KEY = ["office", "events"] as const;
const EVENT_ROTATION_INTERVAL_MS = 12_000;

const eventDateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const eventTimeFormatter = new Intl.DateTimeFormat("en-IN", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const formatEventSchedule = (value: string): string => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return `${eventDateFormatter.format(date)} · ${eventTimeFormatter.format(date)}`;
};

export function useOfficeEvents() {
  const queryClient = useQueryClient();
  const eventsQuery = useQuery({
    queryKey: OFFICE_EVENTS_QUERY_KEY,
    queryFn: fetchPublishedOfficeEvents,
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: 1,
  });

  useEffect(() => {
    const eventSource = new EventSource(`${API_BASE_URL}/events/stream`);
    const handleEventUpdate = () => {
      void queryClient.invalidateQueries({
        queryKey: OFFICE_EVENTS_QUERY_KEY,
      });
    };
    eventSource.addEventListener("office-events-updated", handleEventUpdate);
    return () => {
      eventSource.removeEventListener(
        "office-events-updated",
        handleEventUpdate,
      );
      eventSource.close();
    };
  }, [queryClient]);

  const upcomingEvents = (eventsQuery.data ?? []).filter((event) =>
    isOfficeEventCurrentOrUpcoming(event.eventDate),
  );

  return {
    ...eventsQuery,
    upcomingEvents,
  };
}

export function OfficeEventBoard({
  events,
}: {
  events: PublicOfficeEvent[];
}) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (activeIndex >= events.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, events.length]);

  useEffect(() => {
    if (events.length < 2) return;
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % events.length);
    }, EVENT_ROTATION_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [events.length]);

  if (!events.length) {
    return null;
  }

  const safeIndex = activeIndex < events.length ? activeIndex : 0;
  const activeEvent = events[safeIndex];
  const image = activeEvent.assets[0];

  return (
    <aside className="office-event-panel" aria-label="Upcoming office events">
      <div className="office-event-panel-inner">
        <div className="office-event-panel-heading">
          <div className="office-event-panel-title">
            <span className="office-event-live-dot" aria-hidden="true" />
            <h2>OFFICE EVENTS</h2>
          </div>
          {events.length > 1 && (
            <span className="office-event-counter" aria-live="polite">
              {safeIndex + 1} / {events.length}
            </span>
          )}
        </div>

        <article
          className="office-event-spotlight"
          key={activeEvent.id}
        >
          <div className="office-event-media">
            {image ? (
              <img
                src={getOfficeEventImageUrl(image.storageKey)}
                alt={activeEvent.title}
                loading="eager"
              />
            ) : (
              <div
                className="office-event-media-fallback"
                aria-hidden="true"
              >
                <span>OFFICE EVENT</span>
              </div>
            )}
          </div>

          <div className="office-event-copy">
            <h3>{activeEvent.title}</h3>
            <time
              className="office-event-schedule"
              dateTime={activeEvent.eventDate}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" />
              </svg>
              <span>{formatEventSchedule(activeEvent.eventDate)}</span>
            </time>
            <p>{activeEvent.description}</p>
          </div>
        </article>

        <div className="office-event-panel-footer">
          {events.length > 1 ? (
            <div
              className="office-event-dots"
              role="tablist"
              aria-label="Choose office event"
            >
              {events.map((event, index) => (
                <button
                  key={event.id}
                  type="button"
                  role="tab"
                  aria-selected={index === safeIndex}
                  aria-label={`Show event ${index + 1}: ${event.title}`}
                  className={index === safeIndex ? "active" : ""}
                  onClick={() => setActiveIndex(index)}
                />
              ))}
            </div>
          ) : (
            <span />
          )}
          <img
            className="office-event-watermark"
            src="/star-knowledge-footer.webp"
            alt="Star Knowledge"
          />
        </div>
      </div>
    </aside>
  );
}
