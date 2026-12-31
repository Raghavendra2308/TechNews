import { useState } from 'react'
import { useNewsAutoFetch } from '../../../shared/hooks/useNewsAutoFetch'

export function NewsAutoFetchControl() {
  const autoFetch = useNewsAutoFetch()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const enabled = autoFetch.data ?? true
  const disabled = autoFetch.isPending || autoFetch.isError || saving

  const toggle = async () => {
    if (disabled) return
    const nextEnabled = !enabled
    const confirmed = window.confirm(
      nextEnabled
        ? 'Resume scheduled news fetching? New articles will be added to the public dashboard.'
        : 'Pause scheduled news fetching? Existing articles will remain visible to the public.',
    )
    if (!confirmed) return

    setSaveError('')
    setSaving(true)
    try {
      await autoFetch.setEnabled(nextEnabled)
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : 'Automatic news fetching could not be updated.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="grid gap-4 rounded-2xl border border-cyan-300/15 bg-[linear-gradient(125deg,rgba(8,31,45,.8),rgba(10,22,34,.94)_58%,rgba(9,28,30,.8))] p-5 shadow-[0_14px_38px_rgba(0,0,0,.15)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-[10px] font-bold tracking-[.2em] text-cyan-300 uppercase">
            Scheduled ingestion
          </p>
          <h2 className="mt-1 font-display text-xl font-bold text-white">
            Automatic news updates
          </h2>
          <p className="mt-2 text-sm leading-6 text-ink-300">
            The scheduled worker fetches news independently of admin login.
            Pausing it keeps already-published articles visible to everyone.
          </p>
        </div>
        <span
          className={`rounded-full border px-3 py-1 text-xs font-bold ${
            enabled
              ? 'border-emerald-300/20 bg-emerald-300/10 text-emerald-200'
              : 'border-amber-300/25 bg-amber-300/10 text-amber-200'
          }`}
          role="status"
        >
          {autoFetch.isPending
            ? 'Checking status…'
            : autoFetch.isError
              ? 'Status unavailable'
              : enabled
                ? 'Auto-fetch on'
                : 'Auto-fetch paused'}
        </span>
      </div>

      {autoFetch.isError && (
        <p
          className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200"
          role="alert"
        >
          {autoFetch.error?.message ??
            'Automatic news fetch status could not be loaded.'}
          <button
            type="button"
            className="ml-3 underline"
            onClick={() => void autoFetch.refetch()}
          >
            Try again
          </button>
        </p>
      )}
      {saveError && (
        <p
          className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200"
          role="alert"
        >
          {saveError}
        </p>
      )}

      <div>
        <button
          type="button"
          disabled={disabled}
          onClick={() => void toggle()}
          className={`min-h-11 rounded-xl px-5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
            enabled
              ? 'border border-amber-300/25 bg-amber-300/10 text-amber-100 hover:bg-amber-300/15'
              : 'border border-emerald-300/25 bg-emerald-300/10 text-emerald-100 hover:bg-emerald-300/15'
          }`}
        >
          {saving
            ? 'Updating…'
            : enabled
              ? 'Pause news updates'
              : 'Resume news updates'}
        </button>
      </div>
    </section>
  )
}
