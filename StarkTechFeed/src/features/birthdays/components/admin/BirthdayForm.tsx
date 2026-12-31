import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  birthdaySchema,
  type BirthdayInput,
} from '../../schemas/birthday.schema'
import type { CloudBirthdayRecord } from '../../../../shared/firebase/cloudSchema'

export interface BirthdayFormProps {
  birthday: CloudBirthdayRecord | null
  isSaving: boolean
  errorMessage: string
  onCancel: () => void
  onSave: (input: BirthdayInput, photo: File | null) => Promise<void>
}

export function BirthdayForm({
  birthday,
  isSaving,
  errorMessage,
  onCancel,
  onSave,
}: BirthdayFormProps) {
  const [photo, setPhoto] = useState<File | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BirthdayInput>({
    resolver: zodResolver(birthdaySchema),
    defaultValues: {
      name: birthday?.name ?? '',
      dateOfBirth: birthday?.dateOfBirth ?? '',
      department: birthday?.department ?? undefined,
      designation: birthday?.designation ?? undefined,
      photoUrl: birthday?.photoUrl ?? '',
      active: birthday ? birthday.active === 1 : true,
    },
  })

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
      <section
        className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-line bg-ink-900 p-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="birthday-form-title"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold tracking-[0.14em] text-accent">
              {birthday ? 'EDIT BIRTHDAY' : 'NEW BIRTHDAY'}
            </p>
            <h2 id="birthday-form-title" className="font-display text-2xl text-ink-50">
              {birthday ? 'Edit birthday record' : 'Add birthday record'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            aria-label="Close birthday form"
            className="grid h-9 w-9 place-items-center rounded-lg border border-line text-ink-200 hover:text-accent"
          >
            ×
          </button>
        </div>

        {errorMessage && (
          <p
            className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200"
            role="alert"
          >
            {errorMessage}
          </p>
        )}

        <form
          className="grid gap-4"
          onSubmit={handleSubmit(async (input) => {
            await onSave(input, photo)
          })}
        >
          <label className="grid gap-1 text-sm text-ink-200">
            Name
            <input
              {...register('name')}
              className="rounded-lg border border-line bg-ink-850 px-3 py-2 text-ink-50 outline-none focus:border-accent/60"
            />
            {errors.name && (
              <span className="text-xs text-red-300">{errors.name.message}</span>
            )}
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1 text-sm text-ink-200">
              Date of birth
              <input
                {...register('dateOfBirth')}
                type="date"
                className="rounded-lg border border-line bg-ink-850 px-3 py-2 text-ink-50 outline-none focus:border-accent/60"
              />
              {errors.dateOfBirth && (
                <span className="text-xs text-red-300">
                  {errors.dateOfBirth.message}
                </span>
              )}
            </label>
            <label className="grid gap-1 text-sm text-ink-200">
              Photo URL (optional)
              <input
                {...register('photoUrl')}
                placeholder="https://..."
                className="rounded-lg border border-line bg-ink-850 px-3 py-2 text-ink-50 outline-none focus:border-accent/60"
              />
              {errors.photoUrl && (
                <span className="text-xs text-red-300">
                  {errors.photoUrl.message}
                </span>
              )}
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1 text-sm text-ink-200">
              Department (optional)
              <input
                {...register('department')}
                className="rounded-lg border border-line bg-ink-850 px-3 py-2 text-ink-50 outline-none focus:border-accent/60"
              />
            </label>
            <label className="grid gap-1 text-sm text-ink-200">
              Designation (optional)
              <input
                {...register('designation')}
                className="rounded-lg border border-line bg-ink-850 px-3 py-2 text-ink-50 outline-none focus:border-accent/60"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1 text-sm text-ink-200">
              Profile photo upload
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(changeEvent) => {
                  setPhoto(changeEvent.target.files?.[0] ?? null)
                  changeEvent.target.value = ''
                }}
              />
              <span className="text-xs text-ink-400">
                JPEG, PNG, or WebP up to 5 MB. Shared photos are resized and
                compressed to WebP under 300 KB.
              </span>
            </label>
            <label className="flex items-end gap-2 text-sm text-ink-200">
              <input type="checkbox" {...register('active')} />
              Active (appears on the birthday card)
            </label>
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
              {isSaving ? 'Saving…' : 'Save birthday'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
