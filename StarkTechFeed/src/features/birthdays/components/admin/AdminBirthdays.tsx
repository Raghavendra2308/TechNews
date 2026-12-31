import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { CloudBirthdayRecord } from '../../../../shared/firebase/cloudSchema'
import { addSharedAsset } from '../../../../shared/firebase/assetsCloudRepository'
import { validateImageFile } from '../../../../shared/database/assetsRepository'
import {
  BIRTHDAYS_QUERY_KEYS,
  createBirthday,
  deleteBirthday,
  updateBirthday,
} from '../../repositories/birthdayCloudRepository'
import { useAdminBirthdays } from '../../hooks/useTodaysBirthdays'
import type { BirthdayInput } from '../../schemas/birthday.schema'
import { BirthdayForm } from './BirthdayForm'
import { BirthdaysImportPanel } from './BirthdaysImportPanel'

export function AdminBirthdays() {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<CloudBirthdayRecord | null>(null)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [notice, setNotice] = useState('')
  const [operationError, setOperationError] = useState('')

  const birthdaysQuery = useAdminBirthdays()

  const invalidate = async () => {
    await queryClient.invalidateQueries({
      queryKey: BIRTHDAYS_QUERY_KEYS.admin.slice(0, 1),
    })
    await queryClient.invalidateQueries({
      queryKey: BIRTHDAYS_QUERY_KEYS.today.slice(0, 1),
    })
  }

  const saveBirthday = async (input: BirthdayInput, photo: File | null) => {
    setFormError('')
    setNotice('')
    setIsSaving(true)
    try {
      if (photo) {
        const error = validateImageFile(photo)
        if (error) {
          setFormError(error)
          return
        }
      }
      const saved = editing?.id
        ? await updateBirthday(editing.id, input)
        : await createBirthday(input)
      if (!saved?.id) {
        setFormError('The birthday record could not be saved.')
        return
      }
      setEditing(saved)
      if (photo) {
        await addSharedAsset({
          kind: 'birthday-photo',
          ownerId: saved.id,
          file: photo,
        })
      }
      setIsFormOpen(false)
      setEditing(null)
      setNotice('Birthday record saved.')
      await invalidate()
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'The birthday record could not be saved to the shared store.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  const birthdays = birthdaysQuery.data ?? []

  return (
    <div className="grid gap-6">
      <section className="grid gap-4 rounded-2xl border border-line bg-ink-900/70 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl text-ink-50">Birthdays</h1>
            <p className="text-sm text-ink-400">
              Active records appear automatically on the dashboard birthday card
              on their day, local time.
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
            + Add birthday
          </button>
        </div>

        {notice && (
          <p className="rounded-xl border border-accent/30 bg-accent/10 p-3 text-sm text-accent-soft" role="status">
            {notice}
          </p>
        )}
        {operationError && (
          <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200" role="alert">
            {operationError}
          </p>
        )}

        {birthdaysQuery.isPending ? (
          <p className="text-sm text-ink-400" role="status">
            Loading birthdays…
          </p>
        ) : birthdaysQuery.isError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4">
            <p className="text-sm text-red-200">
              {birthdaysQuery.error?.message ?? 'Shared birthdays could not be loaded.'}
            </p>
            <button
              type="button"
              className="rounded-full border border-red-300/30 px-4 py-2 text-sm text-red-100"
              onClick={() => void birthdaysQuery.refetch()}
            >
              Try again
            </button>
          </div>
        ) : birthdays.length === 0 ? (
          <p className="rounded-xl border border-line bg-ink-850 p-4 text-sm text-ink-300">
            No birthday records yet.
          </p>
        ) : (
          <ul className="grid gap-3">
            {birthdays.map((birthday) => (
              <li
                key={birthday.id}
                className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-ink-850 p-4"
              >
                <div className="min-w-[16ch] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-ink-50">{birthday.name}</h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        birthday.active === 1
                          ? 'bg-accent/15 text-accent'
                          : 'bg-ink-800 text-ink-400'
                      }`}
                    >
                      {birthday.active === 1 ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-400">
                    Born {birthday.dateOfBirth}
                    {birthday.department ? ` · ${birthday.department}` : ''}
                    {birthday.designation ? ` · ${birthday.designation}` : ''}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="rounded-full border border-line px-3 py-1.5 text-xs text-ink-200 hover:text-accent"
                    onClick={() => {
                      setEditing(birthday)
                      setFormError('')
                      setIsFormOpen(true)
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="rounded-full border border-red-500/40 px-3 py-1.5 text-xs text-red-200 hover:bg-red-500/10"
                    onClick={async () => {
                      if (!window.confirm(`Delete "${birthday.name}"?`)) return
                      try {
                        setOperationError('')
                        await deleteBirthday(birthday.id)
                        setNotice('Birthday record deleted.')
                        await invalidate()
                      } catch (error) {
                        setOperationError(
                          error instanceof Error
                            ? error.message
                            : 'The birthday record could not be deleted.',
                        )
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

      <BirthdaysImportPanel />

      {isFormOpen && (
        <BirthdayForm
          birthday={editing}
          isSaving={isSaving}
          errorMessage={formError}
          onCancel={() => {
            if (isSaving) return
            setIsFormOpen(false)
            setEditing(null)
          }}
          onSave={saveBirthday}
        />
      )}
    </div>
  )
}
