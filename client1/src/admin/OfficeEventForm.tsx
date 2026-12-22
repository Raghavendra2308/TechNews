import { useEffect, useRef, useState, type FormEvent } from "react";
import type {
  OfficeEvent,
  OfficeEventAsset,
  OfficeEventInput,
} from "./eventApi";
import { getOfficeEventImageUrl } from "./eventApi";
import { getAuthErrorMessage } from "./authApi";

interface OfficeEventFormProps {
  event: OfficeEvent | null;
  isSaving: boolean;
  errorMessage: string;
  onCancel: () => void;
  onSave: (
    input: OfficeEventInput,
    publish: boolean,
    images: File[],
    onImagesUploaded: () => void,
  ) => Promise<void>;
  onDeleteImage: (eventId: number, assetId: number) => Promise<void>;
}

interface SelectedImage {
  file: File;
  previewUrl: string;
}

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const SUPPORTED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const toLocalDateTime = (value: string | undefined): string => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
};

export function OfficeEventForm({
  event,
  isSaving,
  errorMessage,
  onCancel,
  onSave,
  onDeleteImage,
}: OfficeEventFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const selectedImagesRef = useRef<SelectedImage[]>([]);
  const [title, setTitle] = useState(event?.title ?? "");
  const [description, setDescription] = useState(event?.description ?? "");
  const [eventDate, setEventDate] = useState(
    toLocalDateTime(event?.eventDate),
  );
  const [selectedImages, setSelectedImages] = useState<SelectedImage[]>([]);
  const [existingAssets, setExistingAssets] = useState<OfficeEventAsset[]>(
    event?.assets ?? [],
  );
  const [imageError, setImageError] = useState("");
  const [validationError, setValidationError] = useState("");
  const [deletingAssetId, setDeletingAssetId] = useState<number | null>(null);
  selectedImagesRef.current = selectedImages;

  useEffect(() => {
    setExistingAssets(event?.assets ?? []);
  }, [event?.assets]);

  useEffect(
    () => () => {
      for (const image of selectedImagesRef.current) {
        URL.revokeObjectURL(image.previewUrl);
      }
    },
    [],
  );

  const handleImagesSelected = (
    changeEvent: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(changeEvent.target.files ?? []);
    changeEvent.target.value = "";
    setImageError("");

    if (selectedImages.length + files.length > 5) {
      setImageError("You can attach up to 5 images per save.");
      return;
    }
    const invalidFile = files.find(
      (file) =>
        !SUPPORTED_IMAGE_TYPES.has(file.type) ||
        file.size > MAX_IMAGE_SIZE_BYTES,
    );
    if (invalidFile) {
      setImageError(
        `${invalidFile.name} must be a JPEG, PNG, or WebP image under 5 MB.`,
      );
      return;
    }

    setSelectedImages((current) => [
      ...current,
      ...files.map((file) => ({
        file,
        previewUrl: URL.createObjectURL(file),
      })),
    ]);
  };

  const removeSelectedImage = (previewUrl: string) => {
    URL.revokeObjectURL(previewUrl);
    setSelectedImages((current) =>
      current.filter((image) => image.previewUrl !== previewUrl),
    );
  };

  const removeExistingImage = async (asset: OfficeEventAsset) => {
    if (!event || !window.confirm(`Remove "${asset.originalName}"?`)) return;
    setImageError("");
    setDeletingAssetId(asset.id);
    try {
      await onDeleteImage(event.id, asset.id);
      setExistingAssets((current) =>
        current.filter((currentAsset) => currentAsset.id !== asset.id),
      );
    } catch (error) {
      setImageError(getAuthErrorMessage(error));
    } finally {
      setDeletingAssetId(null);
    }
  };

  const parsedEventDate = eventDate ? new Date(eventDate) : null;
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const isPastEventDate =
    parsedEventDate !== null &&
    !Number.isNaN(parsedEventDate.getTime()) &&
    parsedEventDate.getTime() < startOfToday.getTime();

  const submit = (publish: boolean) => {
    setValidationError("");
    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();
    if (!trimmedTitle || !trimmedDescription) {
      setValidationError("Enter a non-empty event title and description.");
      return;
    }
    const date = new Date(eventDate);
    if (Number.isNaN(date.getTime())) {
      setValidationError("Enter a valid event date and time.");
      return;
    }
    void onSave(
      {
        title: trimmedTitle,
        description: trimmedDescription,
        eventDate: date.toISOString(),
      },
      publish,
      selectedImages.map(({ file }) => file),
      () => {
        for (const image of selectedImagesRef.current) {
          URL.revokeObjectURL(image.previewUrl);
        }
        setSelectedImages([]);
      },
    );
  };

  const handleSubmit = (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    submit(false);
  };

  return (
    <div className="admin-modal-backdrop">
      <section
        className="admin-card admin-event-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="office-event-form-title"
      >
        <div className="admin-modal-heading">
          <div>
            <span className="admin-eyebrow">
              {event ? "EDIT EVENT" : "NEW EVENT"}
            </span>
            <h2 id="office-event-form-title">
              {event ? "Edit office event" : "Add office event"}
            </h2>
          </div>
          <button
            className="admin-icon-button"
            type="button"
            aria-label="Close event form"
            onClick={onCancel}
            disabled={isSaving}
          >
            ×
          </button>
        </div>

        {(errorMessage || validationError) && (
          <div className="admin-alert" role="alert">
            {validationError || errorMessage}
          </div>
        )}

        <form
          ref={formRef}
          className="admin-form admin-event-form"
          onSubmit={handleSubmit}
        >
          <label htmlFor="event-title">Event title</label>
          <input
            id="event-title"
            name="title"
            type="text"
            maxLength={200}
            value={title}
            onChange={(changeEvent) => setTitle(changeEvent.target.value)}
            required
            autoFocus
            disabled={isSaving}
          />

          <label htmlFor="event-description">Description</label>
          <textarea
            id="event-description"
            name="description"
            maxLength={10_000}
            rows={5}
            value={description}
            onChange={(changeEvent) =>
              setDescription(changeEvent.target.value)
            }
            required
            disabled={isSaving}
          />

          <label htmlFor="event-date">Event date and time</label>
          <input
            id="event-date"
            name="eventDate"
            type="datetime-local"
            value={eventDate}
            onChange={(changeEvent) => setEventDate(changeEvent.target.value)}
            required
            disabled={isSaving}
          />

          <p className="admin-form-hint">
            The date and time use this device’s local time zone.
          </p>
          {isPastEventDate && (
            <p className="admin-form-warning" role="status">
              This date is before today, so it will stay hidden on the TV dashboard.
            </p>
          )}

          <div className="admin-event-image-section">
            <label htmlFor="event-images">Event images</label>
            <input
              id="event-images"
              name="images"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handleImagesSelected}
              disabled={isSaving}
            />
            <p className="admin-form-hint">
              JPEG, PNG, or WebP; up to 5 images per save, 5 MB each.
            </p>
            {imageError && (
              <p className="admin-form-inline-error" role="alert">
                {imageError}
              </p>
            )}
            {(existingAssets.length > 0 || selectedImages.length > 0) && (
              <div className="admin-event-image-grid">
                {existingAssets.map((asset) => (
                  <div className="admin-event-image-item" key={asset.id}>
                    <img
                      src={getOfficeEventImageUrl(asset.storageKey)}
                      alt={asset.originalName}
                    />
                    <span title={asset.originalName}>{asset.originalName}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${asset.originalName}`}
                      onClick={() => void removeExistingImage(asset)}
                      disabled={isSaving || deletingAssetId === asset.id}
                    >
                      {deletingAssetId === asset.id ? "Removing…" : "Remove"}
                    </button>
                  </div>
                ))}
                {selectedImages.map((image) => (
                  <div
                    className="admin-event-image-item"
                    key={image.previewUrl}
                  >
                    <img src={image.previewUrl} alt={image.file.name} />
                    <span title={image.file.name}>{image.file.name}</span>
                    <button
                      type="button"
                      onClick={() => removeSelectedImage(image.previewUrl)}
                      disabled={isSaving}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="admin-form-actions">
            <button
              className="admin-button admin-button-secondary"
              type="button"
              onClick={onCancel}
              disabled={isSaving}
            >
              Cancel
            </button>
            <button
              className="admin-button admin-button-secondary"
              type="submit"
              disabled={isSaving}
            >
              {isSaving ? "Saving…" : "Save draft"}
            </button>
            <button
              className="admin-button admin-button-primary"
              type="button"
              onClick={() => {
                if (formRef.current?.reportValidity()) submit(true);
              }}
              disabled={isSaving}
            >
              {isSaving ? "Saving…" : "Save and publish"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
