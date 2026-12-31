import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  OFFICE_EVENT_CATEGORIES,
  adminOfficeEventSchema,
  type AdminOfficeEventInput,
} from '../../schemas/officeEvent.schema'
import type { CloudOfficeEventRecord } from '../../../../shared/firebase/cloudSchema'

export interface EventFormProps {
  event: CloudOfficeEventRecord | null
  isSaving: boolean
  errorMessage: string
  onCancel: () => void
  onSave: (input: AdminOfficeEventInput, images: File[]) => Promise<void>
}

export function EventForm({
  event,
  isSaving,
  errorMessage,
  onCancel,
  onSave,
}: EventFormProps) {
  const [images, setImages] = useState<File[]>([])
  const [imageError, setImageError] = useState('')

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<AdminOfficeEventInput>({
    resolver: zodResolver(adminOfficeEventSchema),
    defaultValues: {
      title: event?.title ?? '',
      description: event?.description ?? '',
      eventDate: event?.eventDate ?? '',
      startTime: event?.startTime ?? '',
      endTime: event?.endTime ?? '',
      category: (event?.category ?? 'Meeting') as AdminOfficeEventInput['category'],
      status: (event?.status ?? 'PUBLISHED') as AdminOfficeEventInput['status'],
    },
  })
  const status = watch('status')

  useEffect(() => {
    setImages([])
    setImageError('')
  }, [event?.id])

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
      <section
        className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-line bg-ink-900 p-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="office-event-form-title"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold tracking-[0.14em] text-accent">
              {event ? 'EDIT EVENT' : 'NEW EVENT'}
            </p>
            <h2
              id="office-event-form-title"
              className="font-display text-2xl text-ink-50"
            >
              {event ? 'Edit office event' : 'Add office event'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            aria-label="Close event form"
            className="grid h-9 w-9 place-items-center rounded-lg border border-line text-ink-200 hover:text-accent"
          >
            ×
          </button>
        </div>

        {(errorMessage || imageError) && (
          <p
            className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200"
            role="alert"
          >
            {imageError || errorMessage}
          </p>
        )}

        <form
          className="grid gap-4"
          onSubmit={handleSubmit(async (input) => {
            if (!event && images.length === 0) {
              setImageError('Choose at least one event image.')
              return
            }
            await onSave(input, images)
          })}
        >
          <label className="grid gap-1 text-sm text-ink-200">
            Event title (optional)
            <input
              {...register('title')}
              maxLength={200}
              className="rounded-lg border border-line bg-ink-850 px-3 py-2 text-ink-50 outline-none focus:border-accent/60"
            />
            {errors.title && (
              <span className="text-xs text-red-300">
                {errors.title.message}
              </span>
            )}
          </label>

          <label className="grid gap-1 text-sm text-ink-200">
            Description (optional)
            <textarea
              {...register('description')}
              maxLength={4_000}
              rows={4}
              className="rounded-lg border border-line bg-ink-850 px-3 py-2 text-ink-50 outline-none focus:border-accent/60"
            />
            {errors.description && (
              <span className="text-xs text-red-300">
                {errors.description.message}
              </span>
            )}
          </label>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="grid gap-1 text-sm text-ink-200">
              Event date (optional)
              <input
                {...register('eventDate')}
                type="date"
                className="rounded-lg border border-line bg-ink-850 px-3 py-2 text-ink-50 outline-none focus:border-accent/60"
              />
              {errors.eventDate && (
                <span className="text-xs text-red-300">
                  {errors.eventDate.message}
                </span>
              )}
            </label>
            <label className="grid gap-1 text-sm text-ink-200">
              Start time (optional)
              <input
                {...register('startTime')}
                type="time"
                className="rounded-lg border border-line bg-ink-850 px-3 py-2 text-ink-50 outline-none focus:border-accent/60"
              />
              {errors.startTime && (
                <span className="text-xs text-red-300">
                  {errors.startTime.message}
                </span>
              )}
            </label>
            <label className="grid gap-1 text-sm text-ink-200">
              End time (optional)
              <input
                {...register('endTime')}
                type="time"
                className="rounded-lg border border-line bg-ink-850 px-3 py-2 text-ink-50 outline-none focus:border-accent/60"
              />
              {errors.endTime && (
                <span className="text-xs text-red-300">
                  {errors.endTime.message}
                </span>
              )}
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1 text-sm text-ink-200">
              Category
              <select
                {...register('category')}
                className="rounded-lg border border-line bg-ink-850 px-3 py-2 text-ink-50 outline-none focus:border-accent/60"
              >
                {OFFICE_EVENT_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm text-ink-200">
              Status
              <select
                {...register('status')}
                className="rounded-lg border border-line bg-ink-850 px-3 py-2 text-ink-50 outline-none focus:border-accent/60"
              >
                <option value="DRAFT">Draft</option>
                <option value="PUBLISHED">Published</option>
              </select>
            </label>
          </div>

          <div className="grid gap-1 text-sm text-ink-200">
            <span>Event image{event ? '' : ' (required)'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              aria-required={!event}
              onChange={(changeEvent) => {
                const files = Array.from(changeEvent.target.files ?? [])
                changeEvent.target.value = ''
                setImageError('')
                if (!event && images.length === 0 && files.length === 0) {
                  setImageError('Choose at least one event image.')
                  return
                }
                if (images.length + files.length > 5) {
                  setImageError('Attach up to 5 images per save.')
                  return
                }
                setImages((current) => [...current, ...files])
              }}
            />
            <span className="text-xs text-ink-400">
              {event
                ? 'JPEG, PNG, or WebP; up to 5 images, 5 MB each.'
                : 'At least one image is required. JPEG, PNG, or WebP; up to 5 images, 5 MB each.'}{' '}
              Shared images are resized and compressed to WebP under 300 KB each.
            </span>
            {images.length > 0 && (
              <ul className="grid gap-1 text-xs text-ink-300">
                {images.map((image) => (
                  <li key={image.name + image.size}>
                    {image.name}
                    <button
                      type="button"
                      className="ml-2 text-red-300 hover:underline"
                      onClick={() =>
                        setImages((current) =>
                          current.filter((file) => file !== image),
                        )
                      }
                    >
                      remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-2 flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={onCancel}
              disabled={isSaving}
              className="rounded-full border border-line px-4 py-2 text-sm text-ink-200 hover:text-accent"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-full bg-accent px-5 py-2 text-sm font-semibold text-ink-950 hover:bg-accent-strong"
            >
              {isSaving
                ? 'Saving…'
                : status === 'PUBLISHED'
                  ? 'Publish event'
                  : 'Save draft'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
