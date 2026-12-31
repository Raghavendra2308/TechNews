import { useState } from 'react'
import { useSiteMaintenance } from '../../../shared/hooks/useSiteMaintenance'

export function SiteMaintenanceControl() {
  const maintenance = useSiteMaintenance()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const enabled = maintenance.data?.enabled ?? false
  const disabled =
    maintenance.isPending || maintenance.isError || saving

  const toggle = async () => {
    if (disabled) return
    const nextEnabled = !enabled
    const confirmed = window.confirm(
      nextEnabled
        ? 'Stop the public site? Visitors will see a maintenance page, and public Firestore content access will be blocked.'
        : 'Resume the public site? Visitors will see the dashboard and public content access will resume.',
    )
    if (!confirmed) return

    setSaveError('')
    setSaving(true)
    try {
      await maintenance.setEnabled(nextEnabled)
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : 'The site availability setting could not be changed.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section
      aria-labelledby="site-availability-title"
      className="grid gap-4 rounded-2xl border border-amber-300/20 bg-[linear-gradient(125deg,rgba(45,31,12,.4),rgba(10,22,34,.94)_52%)] p-5 shadow-[0_14px_38px_rgba(0,0,0,.18)] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-[10px] font-bold tracking-[.2em] text-amber-300 uppercase">
            Emergency control
          </p>
          <h2
            id="site-availability-title"
            className="mt-1 font-display text-xl font-bold text-white"
          >
            Public site availability
          </h2>
          <p className="mt-2 text-sm leading-6 text-ink-300">
            Pause the public dashboard and block public Firestore content access.
            Admin access remains available so you can resume the site.
          </p>
        </div>
        <span
          className={`rounded-full border px-3 py-1 text-xs font-bold ${
            enabled
              ? 'border-amber-300/25 bg-amber-300/10 text-amber-200'
              : 'border-emerald-300/20 bg-emerald-300/10 text-emerald-200'
          }`}
          role="status"
        >
          {maintenance.isPending
            ? 'Checking status…'
            : maintenance.isError
              ? 'Status unavailable'
              : enabled
                ? 'Public site paused'
                : 'Public site live'}
        </span>
      </div>

      {maintenance.isError && (
        <p
          className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200"
          role="alert"
        >
          {maintenance.error?.message ?? 'Site status could not be loaded.'}
          <button
            type="button"
            className="ml-3 underline"
            onClick={() => void maintenance.refetch()}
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
              ? 'border border-emerald-300/25 bg-emerald-300/10 text-emerald-100 hover:bg-emerald-300/15'
              : 'border border-amber-300/25 bg-amber-300/10 text-amber-100 hover:bg-amber-300/15'
          }`}
        >
          {saving
            ? 'Updating…'
            : enabled
              ? 'Resume public site'
              : 'Stop public site'}
        </button>
      </div>
    </section>
  )
}
