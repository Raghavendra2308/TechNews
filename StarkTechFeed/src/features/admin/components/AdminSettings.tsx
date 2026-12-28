import {
  blockedNewsSources,
  fetchableNewsSources,
} from '../../../shared/constants/newsSources'
import { useAppSettings } from '../../../shared/hooks/useAppSettings'

const REFRESH_OPTIONS = [15, 30, 60] as const

export function AdminSettings() {
  const settings = useAppSettings()
  return (
    <div className="grid gap-6">
      <section className="grid gap-2">
        <h1 className="font-display text-3xl text-ink-50">Settings</h1>
        <p className="text-sm text-ink-400">Refresh cadence and news source selection.</p>
      </section>

      <section className="grid gap-4 rounded-2xl border border-line bg-ink-900/70 p-6">
        <h2 className="font-display text-xl text-ink-50">News refresh</h2>
        <div className="flex flex-wrap items-center gap-3">
          {REFRESH_OPTIONS.map((minutes) => (
            <button key={minutes} type="button" aria-pressed={settings.data?.refreshMinutes === minutes} onClick={() => void settings.updateSettings({ refreshMinutes: minutes })} className={`rounded-full px-4 py-2 text-sm font-semibold ${settings.data?.refreshMinutes === minutes ? 'bg-accent text-ink-950' : 'border border-line bg-ink-850 text-ink-200 hover:text-accent'}`}>
              Every {minutes} minutes
            </button>
          ))}
        </div>
        <h3 className="mt-2 text-sm font-semibold text-ink-200">Enabled browser-fetchable sources</h3>
        <ul className="grid gap-2 sm:grid-cols-2">
          {fetchableNewsSources.map((source) => {
            const enabled = settings.data?.enabledSources.includes(source.name) ?? true
            return <li key={source.name}><label className="flex items-center gap-2 rounded-xl border border-line bg-ink-850 px-3 py-2 text-sm text-ink-100"><input type="checkbox" checked={enabled} disabled={settings.isPending} onChange={() => {
              const current = settings.data?.enabledSources ?? []
              const next = enabled ? current.filter((name) => name !== source.name) : [...current, source.name]
              void settings.updateSettings({ enabledSources: next })
            }} />{source.name}</label></li>
          })}
        </ul>
        <details className="rounded-xl border border-line bg-ink-850 p-4">
          <summary className="cursor-pointer text-sm text-ink-200">Sources blocked for browser fetching ({blockedNewsSources.length})</summary>
          <ul className="mt-3 grid gap-2 text-xs text-ink-400">{blockedNewsSources.map((source) => <li key={source.name}><span className="text-ink-200">{source.name}</span> — {source.blockedReason}</li>)}</ul>
        </details>
      </section>

    </div>
  )
}
