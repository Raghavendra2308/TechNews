import { useState } from 'react'
import {
  blockedNewsSources,
  fetchableNewsSources,
} from '../../../shared/constants/newsSources'
import { useAppSettings } from '../../../shared/hooks/useAppSettings'

const REFRESH_OPTIONS = [15, 30, 60] as const

export function AdminSettings() {
  const settings = useAppSettings()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const update = async (patch: Parameters<typeof settings.updateSettings>[0]) => {
    setError('')
    setSaving(true)
    try {
      await settings.updateSettings(patch)
    } catch (updateError) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : 'Shared settings could not be updated.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid gap-6">
      <section className="grid gap-2">
        <h1 className="font-display text-3xl text-ink-50">Settings</h1>
        <p className="text-sm text-ink-400">Scheduled refresh cadence and news source selection.</p>
      </section>

      {settings.isError && (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200" role="alert">
          {settings.error?.message ?? 'Shared settings could not be loaded.'}
          <button
            type="button"
            className="ml-3 underline"
            onClick={() => void settings.refetch()}
          >
            Try again
          </button>
        </p>
      )}
      {error && (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200" role="alert">
          {error}
        </p>
      )}

      <section className="grid gap-4 rounded-2xl border border-line bg-ink-900/70 p-6">
        <h2 className="font-display text-xl text-ink-50">News refresh</h2>
        <p className="max-w-3xl text-sm leading-6 text-ink-400">
          A GitHub Actions worker checks every 30 minutes. The 15-minute option
          is therefore best-effort and cannot run more often than the scheduled
          worker.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {REFRESH_OPTIONS.map((minutes) => (
            <button key={minutes} type="button" disabled={saving || settings.isPending} aria-pressed={settings.data?.refreshMinutes === minutes} onClick={() => void update({ refreshMinutes: minutes })} className={`rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-50 ${settings.data?.refreshMinutes === minutes ? 'bg-accent text-ink-950' : 'border border-line bg-ink-850 text-ink-200 hover:text-accent'}`}>
              Every {minutes} minutes
            </button>
          ))}
        </div>
        <h3 className="mt-2 text-sm font-semibold text-ink-200">Browser-fetchable sources</h3>
        <ul className="grid gap-2 sm:grid-cols-2">
          {fetchableNewsSources.map((source) => {
            const enabled = settings.data?.enabledSources.includes(source.name) ?? true
            return <li key={source.name}><label className="flex items-center gap-2 rounded-xl border border-line bg-ink-850 px-3 py-2 text-sm text-ink-100"><input type="checkbox" checked={enabled} disabled={settings.isPending || saving} onChange={() => {
              const current = settings.data?.enabledSources ?? []
              const next = enabled ? current.filter((name) => name !== source.name) : [...current, source.name]
              void update({ enabledSources: next })
            }} />{source.name}</label></li>
          })}
        </ul>
        <details className="rounded-xl border border-line bg-ink-850 p-4">
          <summary className="cursor-pointer text-sm text-ink-200">
            Server-worker sources ({blockedNewsSources.length})
          </summary>
          <p className="mt-2 text-xs leading-5 text-ink-400">
            These feeds cannot be fetched directly by the browser. The scheduled
            server worker can fetch them, so they can be enabled here.
          </p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {blockedNewsSources.map((source) => {
              const enabled =
                settings.data?.serverEnabledSources.includes(source.name) ?? true
              return (
                <li key={source.name}>
                  <label className="flex items-center gap-2 rounded-xl border border-line bg-ink-900 px-3 py-2 text-sm text-ink-100">
                    <input
                      type="checkbox"
                      checked={enabled}
                      disabled={settings.isPending || saving}
                      onChange={() => {
                        const current =
                          settings.data?.serverEnabledSources ?? []
                        const next = enabled
                          ? current.filter((name) => name !== source.name)
                          : [...current, source.name]
                        void update({ serverEnabledSources: next })
                      }}
                    />
                    <span>{source.name}</span>
                  </label>
                </li>
              )
            })}
          </ul>
        </details>
      </section>

    </div>
  )
}
