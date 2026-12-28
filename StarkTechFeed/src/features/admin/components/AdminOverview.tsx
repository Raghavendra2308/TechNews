import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  blockedNewsSources,
  fetchableNewsSources,
} from '../../../shared/constants/newsSources'
import { appDb } from '../../../shared/database/db'
import { formatAbsoluteTime } from '../../../shared/utils/time'
import { countActiveBirthdays } from '../../birthdays/repositories/birthdayRepository'
import { countEventsByStatus } from '../../office-events/repositories/officeEventRepository'
import { countNews } from '../../news/repositories/newsRepository'
import { listSourceRuns } from '../../news/repositories/sourceRunsRepository'

interface StorageEstimate {
  usage: number
  quota: number
}

const megabytes = (bytes: number): string =>
  `${(bytes / (1_024 * 1_024)).toFixed(1)} MB`

export function AdminOverview() {
  const newsQuery = useQuery({
    queryKey: ['admin', 'overview', 'news-count'],
    queryFn: () => countNews(appDb),
    refetchInterval: 60_000,
  })
  const eventsQuery = useQuery({
    queryKey: ['admin', 'overview', 'event-counts'],
    queryFn: () => countEventsByStatus(appDb),
    refetchInterval: 60_000,
  })
  const birthdaysQuery = useQuery({
    queryKey: ['admin', 'overview', 'birthday-count'],
    queryFn: () => countActiveBirthdays(appDb),
    refetchInterval: 60_000,
  })
  const runsQuery = useQuery({
    queryKey: ['admin', 'overview', 'source-runs'],
    queryFn: () => listSourceRuns(appDb),
    refetchInterval: 60_000,
  })
  const storageQuery = useQuery({
    queryKey: ['admin', 'overview', 'storage'],
    queryFn: async (): Promise<StorageEstimate | null> => {
      const estimate = await navigator.storage?.estimate?.()
      return estimate ? { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 } : null
    },
    refetchInterval: 60_000,
  })

  const runsBySource = new Map(
    (runsQuery.data ?? []).map((run) => [run.sourceName, run]),
  )
  const metricCards = [
    {
      label: 'Stored news',
      value: newsQuery.data ?? '—',
      note: 'Articles from the latest 72 hours',
      mark: 'N',
      tint: 'from-cyan-400/20 to-cyan-400/[.02] text-cyan-200',
    },
    {
      label: 'Published events',
      value: eventsQuery.data?.published ?? '—',
      note: `${eventsQuery.data?.draft ?? 0} saved as drafts`,
      mark: 'E',
      tint: 'from-emerald-400/20 to-emerald-400/[.02] text-emerald-200',
    },
    {
      label: 'Birthday records',
      value: birthdaysQuery.data ?? '—',
      note: 'Active in the local calendar',
      mark: 'B',
      tint: 'from-violet-400/20 to-violet-400/[.02] text-violet-200',
    },
    {
      label: 'Browser storage',
      value: storageQuery.data ? megabytes(storageQuery.data.usage) : '—',
      note: storageQuery.data
        ? `of ${megabytes(storageQuery.data.quota)} available quota`
        : 'Storage estimate unavailable',
      mark: 'DB',
      tint: 'from-amber-400/20 to-amber-400/[.02] text-amber-100',
    },
  ]

  const shortcuts = [
    { to: '/admin/events', title: 'Office events', description: 'Publish and schedule dashboard events' },
    { to: '/admin/birthdays', title: 'Birthdays', description: 'Manage employee birthday cards' },
    { to: '/admin/imports', title: 'Excel imports', description: 'Import event and birthday lists' },
    { to: '/admin/settings', title: 'Settings', description: 'Sources, refresh and admin access' },
  ]

  return (
    <div className="grid gap-7 xl:gap-9">
      <section className="relative overflow-hidden rounded-[28px] border border-cyan-300/10 bg-[linear-gradient(125deg,rgba(8,28,43,.96),rgba(7,18,30,.94)_58%,rgba(9,35,29,.9))] px-6 py-7 shadow-[0_22px_65px_rgba(0,0,0,.24)] sm:px-8 sm:py-9 lg:px-10">
        <div className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full bg-cyan-400/[.08] blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 right-1/4 h-56 w-56 rounded-full bg-emerald-400/[.07] blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold tracking-[.22em] text-accent uppercase">Control room</p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">
              Dashboard overview
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-ink-300 sm:text-base">
              Your local news, office events and birthday data at a glance.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/admin/events" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-bold text-ink-950 shadow-[0_10px_28px_rgba(34,197,94,.18)] transition hover:-translate-y-0.5 hover:bg-accent-soft">
              <span aria-hidden="true">+</span> Create office event
            </Link>
            <Link to="/admin/birthdays" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/10 bg-white/[.04] px-5 text-sm font-semibold text-ink-100 transition hover:border-cyan-300/30 hover:bg-white/[.07]">
              Manage birthdays
            </Link>
          </div>
        </div>
      </section>

      <section aria-label="Dashboard metrics" className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        {metricCards.map((card) => (
          <article key={card.label} className="group relative overflow-hidden rounded-2xl border border-white/[.07] bg-[#0a1622]/90 p-5 shadow-[0_14px_38px_rgba(0,0,0,.18)] transition hover:-translate-y-1 hover:border-white/[.13] sm:p-6">
            <div className={`pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-br ${card.tint} opacity-60`} />
            <div className="relative flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold tracking-[.12em] text-ink-400 uppercase">{card.label}</p>
                <p className="mt-4 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">{card.value}</p>
                <p className="mt-2 text-xs leading-5 text-ink-400 sm:text-sm">{card.note}</p>
              </div>
              <span className={`grid h-11 min-w-11 place-items-center rounded-xl border border-white/[.08] bg-gradient-to-br ${card.tint} text-xs font-extrabold`} aria-hidden="true">
                {card.mark}
              </span>
            </div>
          </article>
        ))}
      </section>

      <div className="grid gap-5 2xl:grid-cols-[minmax(280px,.75fr)_minmax(0,1.6fr)]">
        <section className="rounded-2xl border border-white/[.07] bg-[#0a1622]/90 p-5 sm:p-6">
          <div className="mb-5">
            <p className="text-[10px] font-bold tracking-[.2em] text-accent uppercase">Shortcuts</p>
            <h2 className="mt-1 font-display text-xl font-bold text-white">Manage content</h2>
          </div>
          <div className="grid gap-3">
            {shortcuts.map((action, index) => (
              <Link key={action.to} to={action.to} className="group flex items-center gap-3 rounded-xl border border-white/[.06] bg-white/[.025] p-3.5 transition hover:border-accent/25 hover:bg-accent/[.05]">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/[.05] text-[10px] font-bold text-ink-400 group-hover:text-accent">{String(index + 1).padStart(2, '0')}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink-100 group-hover:text-white">{action.title}</span>
                  <span className="mt-0.5 block text-xs text-ink-500">{action.description}</span>
                </span>
                <span className="text-lg text-ink-500 transition group-hover:translate-x-0.5 group-hover:text-accent" aria-hidden="true">→</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="min-w-0 rounded-2xl border border-white/[.07] bg-[#0a1622]/90 p-5 sm:p-6">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold tracking-[.2em] text-cyan-300 uppercase">Ingestion monitor</p>
              <h2 className="mt-1 font-display text-xl font-bold text-white">News source status</h2>
            </div>
            <span className="rounded-full border border-white/[.07] bg-white/[.03] px-3 py-1 text-xs text-ink-400">
              {fetchableNewsSources.length} browser sources
            </span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {fetchableNewsSources.map((source) => {
              const run = runsBySource.get(source.name)
              const state = run?.lastError ? 'Attention' : run?.lastSuccessAt ? 'Live' : 'Waiting'
              const detail = run?.lastError
                ? run.lastError
                : run?.lastSuccessAt
                  ? `Updated ${formatAbsoluteTime(run.lastSuccessAt)} · +${run.lastInserted} stored`
                  : 'Waiting for the first refresh cycle'
              return (
                <article key={source.name} className="min-w-0 rounded-xl border border-white/[.06] bg-[#07111b] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate text-sm font-semibold text-ink-100">{source.name}</h3>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      state === 'Live' ? 'bg-emerald-400/10 text-emerald-300' :
                      state === 'Attention' ? 'bg-red-400/10 text-red-300' :
                      'bg-white/[.06] text-ink-400'
                    }`}>{state}</span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs leading-5 text-ink-500" title={detail}>{detail}</p>
                </article>
              )
            })}
          </div>
          <details className="mt-4 rounded-xl border border-white/[.06] bg-[#07111b] p-4">
            <summary className="cursor-pointer text-sm font-medium text-ink-300">
              Browser-blocked sources <span className="ml-1 text-ink-500">({blockedNewsSources.length})</span>
            </summary>
            <ul className="mt-3 grid gap-2 text-xs leading-5 text-ink-500 sm:grid-cols-2">
              {blockedNewsSources.map((source) => (
                <li key={source.name}>
                  <span className="font-semibold text-ink-300">{source.name}</span> — {source.blockedReason}
                </li>
              ))}
            </ul>
          </details>
        </section>
      </div>
    </div>
  )
}
