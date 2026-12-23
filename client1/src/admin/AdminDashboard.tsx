import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import {
  getAuthErrorMessage,
  logoutAdmin,
  type AuthUser,
} from "./authApi";
import { ADMIN_USER_QUERY_KEY } from "./AdminRoutes";
import { API_BASE_URL } from "../newsApi";
import { OFFICE_EVENTS_QUERY_KEY } from "../dashboard/components/OfficeEventBoard";
import { OfficeEventForm } from "./OfficeEventForm";
import {
  createOfficeEvent,
  deleteOfficeEvent,
  deleteOfficeEventImage,
  fetchAdminEvents,
  getOfficeEventImageUrl,
  importOfficeEvents,
  isOfficeEventCurrentOrUpcoming,
  publishOfficeEvent,
  unpublishOfficeEvent,
  uploadOfficeEventImages,
  updateOfficeEvent,
  type OfficeEvent,
  type OfficeEventInput,
  type OfficeEventStatus,
} from "./eventApi";

const ADMIN_EVENTS_QUERY_KEY = ["admin", "events"] as const;
type EventFilter = "ALL" | OfficeEventStatus;

const eventDateFormatter = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
});

const formatEventDate = (value: string | null): string => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : eventDateFormatter.format(date);
};

export function AdminDashboard() {
  const { user } = useOutletContext<{ user: AuthUser }>();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const importInputRef = useRef<HTMLInputElement>(null);
  const eventsQuery = useQuery({
    queryKey: ADMIN_EVENTS_QUERY_KEY,
    queryFn: fetchAdminEvents,
    staleTime: 30_000,
    retry: 1,
    refetchInterval: 60_000,
  });
  const [filter, setFilter] = useState<EventFilter>("ALL");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<OfficeEvent | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [pendingEventId, setPendingEventId] = useState<number | null>(null);
  const [formError, setFormError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [isSigningOut, setIsSigningOut] = useState(false);

  const invalidateEventQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ADMIN_EVENTS_QUERY_KEY }),
      queryClient.invalidateQueries({ queryKey: OFFICE_EVENTS_QUERY_KEY }),
    ]);
  };

  useEffect(() => {
    const eventSource = new EventSource(`${API_BASE_URL}/events/stream`);
    const handleEventUpdate = () => {
      void queryClient.invalidateQueries({
        queryKey: ADMIN_EVENTS_QUERY_KEY,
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

  const events = eventsQuery.data ?? [];
  const visibleEvents =
    filter === "ALL"
      ? events
      : events.filter((event) => event.status === filter);

  const openNewEventForm = () => {
    setEditingEvent(null);
    setFormError("");
    setIsFormOpen(true);
  };

  const openEditEventForm = (event: OfficeEvent) => {
    setEditingEvent(event);
    setFormError("");
    setIsFormOpen(true);
  };

  const closeEventForm = () => {
    if (isSaving) return;
    setIsFormOpen(false);
    setEditingEvent(null);
    setFormError("");
  };

  const handleSaveEvent = async (
    input: OfficeEventInput,
    publish: boolean,
    images: File[],
    onImagesUploaded: () => void,
  ): Promise<void> => {
    setFormError("");
    setActionError("");
    setNotice("");
    setIsSaving(true);

    let savedEvent: OfficeEvent | null = null;
    let imagesUploaded = images.length === 0;
    let publicationStarted = false;
    try {
      savedEvent = editingEvent
        ? await updateOfficeEvent(editingEvent.id, input)
        : await createOfficeEvent(input);
      setEditingEvent(savedEvent);

      if (images.length > 0) {
        const uploadedAssets = await uploadOfficeEventImages(
          savedEvent.id,
          images,
        );
        savedEvent = {
          ...savedEvent,
          assets: [...savedEvent.assets, ...uploadedAssets],
        };
        setEditingEvent(savedEvent);
        imagesUploaded = true;
        onImagesUploaded();
      }

      if (publish && savedEvent.status === "DRAFT") {
        publicationStarted = true;
        savedEvent = await publishOfficeEvent(savedEvent.id);
      } else if (!publish && savedEvent.status === "PUBLISHED") {
        publicationStarted = true;
        savedEvent = await unpublishOfficeEvent(savedEvent.id);
      }

      await invalidateEventQueries();
      setIsFormOpen(false);
      setEditingEvent(null);
      setNotice(publish ? "Event published." : "Draft saved.");
    } catch (error) {
      setFormError(
        !savedEvent
          ? getAuthErrorMessage(error)
          : !imagesUploaded
            ? `Event details were saved, but the image upload failed: ${getAuthErrorMessage(error)}`
            : publicationStarted
              ? `Event details were saved, but the publication status could not be changed: ${getAuthErrorMessage(error)}`
              : getAuthErrorMessage(error),
      );
      if (savedEvent) setEditingEvent(savedEvent);
      await invalidateEventQueries();
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteImage = async (
    eventId: number,
    assetId: number,
  ): Promise<void> => {
    await deleteOfficeEventImage(eventId, assetId);
    setEditingEvent((current) =>
      current?.id === eventId
        ? {
            ...current,
            assets: current.assets.filter((asset) => asset.id !== assetId),
          }
        : current,
    );
    await invalidateEventQueries();
  };

  const handleImportFile = async (file: File) => {
    if (file.size > 2 * 1024 * 1024) {
      setActionError("Excel/CSV files must be 2 MB or smaller.");
      return;
    }
    if (
      !window.confirm(
        `Import "${file.name}" as unpublished draft events? Duplicate imported rows will be skipped.`,
      )
    ) {
      return;
    }

    setActionError("");
    setNotice("");
    setIsImporting(true);
    try {
      const result = await importOfficeEvents(file);
      await invalidateEventQueries();
      setNotice(
        `Import complete: ${result.created} created as drafts; ${result.duplicates} duplicate rows skipped.`,
      );
      if (result.errors.length > 0) {
        setActionError(
          `${result.errors.length} row(s) were skipped: ${result.errors.slice(0, 3).join(" ")}`,
        );
      }
    } catch (error) {
      setActionError(getAuthErrorMessage(error));
    } finally {
      setIsImporting(false);
    }
  };

  const handlePublication = async (event: OfficeEvent) => {
    setActionError("");
    setNotice("");
    setPendingEventId(event.id);
    try {
      if (event.status === "PUBLISHED") {
        await unpublishOfficeEvent(event.id);
        setNotice("Event moved to drafts.");
      } else {
        await publishOfficeEvent(event.id);
        setNotice("Event published.");
      }
      await invalidateEventQueries();
    } catch (error) {
      setActionError(getAuthErrorMessage(error));
    } finally {
      setPendingEventId(null);
    }
  };

  const handleDeleteEvent = async (event: OfficeEvent) => {
    if (!window.confirm(`Delete "${event.title}"? This cannot be undone.`)) {
      return;
    }

    setActionError("");
    setNotice("");
    setPendingEventId(event.id);
    try {
      await deleteOfficeEvent(event.id);
      await invalidateEventQueries();
      setNotice("Event deleted.");
    } catch (error) {
      setActionError(getAuthErrorMessage(error));
    } finally {
      setPendingEventId(null);
    }
  };

  const handleSignOut = async () => {
    setActionError("");
    setIsSigningOut(true);
    try {
      await logoutAdmin();
      queryClient.setQueryData(ADMIN_USER_QUERY_KEY, null);
      navigate("/admin/login", { replace: true });
    } catch (error) {
      setActionError(getAuthErrorMessage(error));
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <main className="admin-page admin-dashboard-page">
      <header className="admin-topbar">
        <Link className="admin-brand" to="/" aria-label="Back to TechFeed">
          <span className="admin-brand-mark" aria-hidden="true">
            T
          </span>
          <span>TechFeed</span>
          <span className="admin-brand-divider" aria-hidden="true" />
          <span className="admin-brand-subtitle">Admin</span>
        </Link>
        <div className="admin-topbar-actions">
          <span className="admin-user-email">{user.email}</span>
          <button
            className="admin-button admin-button-secondary"
            type="button"
            onClick={() => void handleSignOut()}
            disabled={isSigningOut}
          >
            {isSigningOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </header>

      <section className="admin-dashboard-content">
        <div className="admin-dashboard-heading">
          <div className="admin-heading">
            <span className="admin-eyebrow">ADMIN WORKSPACE</span>
            <h1>Welcome back</h1>
            <p>Create and publish office events for your TechFeed displays.</p>
          </div>
          <div className="admin-dashboard-actions">
            <input
              ref={importInputRef}
              className="admin-hidden-input"
              type="file"
              accept=".xlsx,.csv"
              onChange={(changeEvent) => {
                const file = changeEvent.target.files?.[0];
                changeEvent.target.value = "";
                if (file) void handleImportFile(file);
              }}
            />
            <button
              className="admin-button admin-button-secondary"
              type="button"
              onClick={() => importInputRef.current?.click()}
              disabled={isImporting}
            >
              {isImporting ? "Importing…" : "Import Excel/CSV"}
            </button>
            <a
              className="admin-template-link"
              href="/office-events-template.csv"
              download
            >
              Download template
            </a>
            <button
              className="admin-button admin-button-primary admin-add-event-button"
              type="button"
              onClick={openNewEventForm}
            >
              <span aria-hidden="true">+</span>
              Add event
            </button>
          </div>
        </div>

        {actionError && (
          <div className="admin-alert" role="alert">
            {actionError}
          </div>
        )}
        {notice && (
          <div className="admin-notice" role="status">
            {notice}
          </div>
        )}

        <section className="admin-event-management" aria-label="Office events">
          <div className="admin-event-management-heading">
            <div>
              <h2>Office events</h2>
              <p>
                Drafts stay private until published. Imports are saved as drafts.
              </p>
            </div>
            <button
              className="admin-button admin-button-secondary"
              type="button"
              onClick={() => void eventsQuery.refetch()}
              disabled={eventsQuery.isFetching}
            >
              {eventsQuery.isFetching ? "Refreshing…" : "Refresh"}
            </button>
          </div>

          <div className="admin-event-filters" role="group" aria-label="Filter events">
            {(
              [
                ["ALL", "All events"],
                ["DRAFT", "Drafts"],
                ["PUBLISHED", "Published"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                className={filter === value ? "active" : ""}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>

          {eventsQuery.isPending ? (
            <div className="admin-event-empty" role="status">
              Loading events…
            </div>
          ) : eventsQuery.isError ? (
            <div className="admin-event-empty admin-event-load-error" role="alert">
              <p>{getAuthErrorMessage(eventsQuery.error)}</p>
              <button
                className="admin-button admin-button-secondary"
                type="button"
                onClick={() => void eventsQuery.refetch()}
              >
                Retry
              </button>
            </div>
          ) : visibleEvents.length === 0 ? (
            <div className="admin-event-empty">
              <strong>
                {filter === "ALL"
                  ? "No office events yet"
                  : `No ${filter.toLowerCase()} events`}
              </strong>
              <p>
                {filter === "ALL"
                  ? "Add an event and save it as a draft or publish it."
                  : "Choose another filter or add a new event."}
              </p>
            </div>
          ) : (
            <div className="admin-event-list">
              {visibleEvents.map((event) => {
                const isCurrentOrUpcoming = isOfficeEventCurrentOrUpcoming(
                  event.eventDate,
                );
                const previewAsset = event.assets[0];
                return (
                  <article className="admin-event-row" key={event.id}>
                    <div className="admin-event-summary">
                      {previewAsset ? (
                        <img
                          className="admin-event-thumbnail"
                          src={getOfficeEventImageUrl(previewAsset.storageKey)}
                          alt=""
                          loading="lazy"
                        />
                      ) : (
                        <div
                          className="admin-event-thumbnail admin-event-thumbnail-fallback"
                          aria-hidden="true"
                        >
                          EV
                        </div>
                      )}
                      <div className="admin-event-details">
                        <div className="admin-event-title-line">
                          <h3>{event.title}</h3>
                          <span
                            className={`admin-event-status ${event.status.toLowerCase()}`}
                          >
                            {event.status === "PUBLISHED" ? "Published" : "Draft"}
                          </span>
                          {!isCurrentOrUpcoming && (
                            <span
                              className="admin-event-status past"
                              title="Before today — hidden on the TV dashboard"
                            >
                              Past (hidden on TV)
                            </span>
                          )}
                          {event.assets.length > 0 && (
                            <span className="admin-event-image-count">
                              {event.assets.length}{" "}
                              {event.assets.length === 1 ? "image" : "images"}
                            </span>
                          )}
                        </div>
                        <p className="admin-event-description">
                          {event.description}
                        </p>
                        {event.eventDate && (
                          <time
                            className="admin-event-date"
                            dateTime={event.eventDate}
                          >
                            {formatEventDate(event.eventDate)}
                          </time>
                        )}
                      </div>
                    </div>
                    <div className="admin-event-actions">
                      <button
                        className="admin-button admin-button-secondary"
                        type="button"
                        onClick={() => openEditEventForm(event)}
                        disabled={pendingEventId === event.id}
                      >
                        Edit
                      </button>
                      <button
                        className="admin-button admin-button-secondary"
                        type="button"
                        onClick={() => void handlePublication(event)}
                        disabled={pendingEventId === event.id}
                      >
                        {pendingEventId === event.id
                          ? "Updating…"
                          : event.status === "PUBLISHED"
                            ? "Unpublish"
                            : "Publish"}
                      </button>
                      <button
                        className="admin-button admin-button-danger"
                        type="button"
                        onClick={() => void handleDeleteEvent(event)}
                        disabled={pendingEventId === event.id}
                      >
                        Delete
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <Link className="admin-back-link" to="/">
          Open TV news dashboard
        </Link>
      </section>

      {isFormOpen && (
        <OfficeEventForm
          event={editingEvent}
          isSaving={isSaving}
          errorMessage={formError}
          onCancel={closeEventForm}
          onSave={handleSaveEvent}
          onDeleteImage={handleDeleteImage}
        />
      )}
    </main>
  );
}
