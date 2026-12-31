import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { NEWS_POLL_INTERVAL_MS } from '../../../shared/constants/appConfig'
import { fetchWorkerNewsArticles } from '../../news/services/newsWorkerApi'
import { countActiveBirthdays } from '../../birthdays/repositories/birthdayCloudRepository'
import { countEventsByStatus } from '../../office-events/repositories/officeEventCloudRepository'
import { SiteMaintenanceControl } from './SiteMaintenanceControl'

interface StorageEstimate {
  usage: number
  quota: number
}

const megabytes = (bytes: number): string =>
  `${(bytes / (1_024 * 1_024)).toFixed(1)} MB`

const QUICK_ACTIONS = [
  {
    to: '/admin/events',
    title: 'Office events',
    description: 'Create, edit and publish events',
    icon: 'EV',
    tone: 'text-emerald-200 bg-emerald-300/10 border-emerald-300/15',
  },
  {
    to: '/admin/birthdays',
    title: 'Birthdays',
    description: 'Manage the team birthday board',
    icon: 'BD',
    tone: 'text-violet-200 bg-violet-300/10 border-violet-300/15',
  },
  {
    to: '/admin/imports',
    title: 'Excel imports',
    description: 'Import event and birthday lists',
    icon: 'XL',
    tone: 'text-cyan-200 bg-cyan-300/10 border-cyan-300/15',
  },
  {
    to: '/admin/data',
    title: 'Data management',
    description: 'Review and migrate shared records',
    icon: 'DB',
    tone: 'text-amber-100 bg-amber-300/10 border-amber-300/15',
  },
  {
    to: '/admin/settings',
    title: 'News feed',
    description: 'Cloudflare Worker feed details',
    icon: 'NS',
    tone: 'text-sky-200 bg-sky-300/10 border-sky-300/15',
  },
] as const

export function AdminOverview() {
  const newsQuery = useQuery({
    queryKey: ['admin', 'overview', 'news-count'],
    queryFn: fetchWorkerNewsArticles,
    staleTime: NEWS_POLL_INTERVAL_MS,
    refetchInterval: NEWS_POLL_INTERVAL_MS,
  })
  const eventsQuery = useQuery({
    queryKey: ['admin', 'overview', 'event-counts'],
    queryFn: countEventsByStatus,
    refetchInterval: 60_000,
  })
  const birthdaysQuery = useQuery({
    queryKey: ['admin', 'overview', 'birthday-count'],
    queryFn: countActiveBirthdays,
    refetchInterval: 60_000,
  })
  const storageQuery = useQuery({
    queryKey: ['admin', 'overview', 'storage'],
    queryFn: async (): Promise<StorageEstimate | null> => {
      const estimate = await navigator.storage?.estimate?.()
      return estimate
        ? { usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 }
        : null
    },
    refetchInterval: 60_000,
  })

  const metricCards = [
    {
      label: 'Worker news',
      value: newsQuery.data?.length ?? '—',
      note: newsQuery.isError
        ? 'Could not load Cloudflare news'
        : 'Recent articles from Cloudflare',
      mark: '01',
      tone: 'from-cyan-400/15 to-cyan-400/[.02] text-cyan-200',
      error: newsQuery.isError,
    },
    {
      label: 'Published events',
      value: eventsQuery.data?.published ?? '—',
      note: eventsQuery.isError
        ? 'Could not load event counts'
        : `${eventsQuery.data?.draft ?? 0} saved as drafts`,
      mark: '02',
      tone: 'from-emerald-400/15 to-emerald-400/[.02] text-emerald-200',
      error: eventsQuery.isError,
    },
    {
      label: 'Birthday records',
      value: birthdaysQuery.data ?? '—',
      note: birthdaysQuery.isError
        ? 'Could not load birthday count'
        : 'Active in the team calendar',
      mark: '03',
      tone: 'from-violet-400/15 to-violet-400/[.02] text-violet-200',
      error: birthdaysQuery.isError,
    },
    {
      label: 'Browser storage',
      value: storageQuery.data ? megabytes(storageQuery.data.usage) : '—',
      note: storageQuery.isError
        ? 'Storage estimate unavailable'
        : storageQuery.data
          ? `of ${megabytes(storageQuery.data.quota)} available quota`
          : 'Local browser usage',
      mark: '04',
      tone: 'from-amber-400/15 to-amber-400/[.02] text-amber-100',
      error: storageQuery.isError,
    },
  ]

  return (
    <div className="grid gap-6 xl:gap-7">
      <header className="relative isolate overflow-hidden rounded-[28px] border border-white/[.08] bg-[radial-gradient(ellipse_at_84%_0%,rgba(34,211,238,.15),transparent_35%),linear-gradient(125deg,#0c1d2b,#08131f_58%,#0b211c)] px-6 py-7 shadow-[0_24px_70px_rgba(0,0,0,.24)] sm:px-8 sm:py-8 lg:px-10 lg:py-9">
        <div
          className="pointer-events-none absolute -right-20 -top-32 -z-10 h-80 w-80 rounded-full border border-cyan-200/[.06]"
          aria-hidden="true"
        />
        <div className="flex flex-wrap items-end justify-between gap-7">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/15 bg-emerald-300/[.06] px-3 py-1.5 text-[10px] font-bold tracking-[.18em] text-emerald-200 uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_12px_rgba(110,231,183,.8)]" />
              Admin control center
            </div>
            <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[42px]">
              Dashboard overview
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-ink-300 sm:text-base">
              Your Cloudflare news, office events and team updates — all in one
              place.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/admin/events"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-bold text-ink-950 shadow-[0_10px_28px_rgba(34,197,94,.18)] transition hover:-translate-y-0.5 hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span className="text-xl leading-none" aria-hidden="true">+</span>
              Create event
            </Link>
            <Link
              to="/admin/settings"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/10 bg-white/[.04] px-5 text-sm font-semibold text-ink-100 transition hover:border-cyan-300/30 hover:bg-white/[.07] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            >
              News feed
            </Link>
          </div>
        </div>
        <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/[.08] pt-4 text-xs text-ink-400">
          <span className="inline-flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-300" />
            Cloudflare Worker news feed
          </span>
          <span>Shared data updates across devices</span>
        </div>
      </header>

      <SiteMaintenanceControl />

      <section
        aria-label="Dashboard metrics"
        className="grid gap-3.5 sm:grid-cols-2 2xl:grid-cols-4"
      >
        {metricCards.map((card) => (
          <article
            key={card.label}
            className="group relative isolate overflow-hidden rounded-2xl border border-white/[.07] bg-[#0a1622]/90 p-5 shadow-[0_12px_34px_rgba(0,0,0,.16)] transition duration-200 hover:-translate-y-0.5 hover:border-white/[.14] sm:p-5"
          >
            <div
              className={`pointer-events-none absolute inset-x-0 top-0 -z-10 h-28 bg-gradient-to-br ${card.tone} opacity-60 transition group-hover:opacity-90`}
            />
            <div className="flex items-start justify-between gap-3">
              <p className="text-[11px] font-bold tracking-[.14em] text-ink-400 uppercase">
                {card.label}
              </p>
              <span className={`rounded-md border border-white/[.07] bg-black/10 px-2 py-1 text-[9px] font-bold tracking-wider ${card.tone.split(' ').at(-1)}`}>
                {card.mark}
              </span>
            </div>
            <p
              className={`mt-5 font-display text-4xl font-bold leading-none tracking-tight ${card.error ? 'text-red-200' : 'text-white'}`}
              aria-label={card.error ? `${card.label}: unavailable` : undefined}
            >
              {card.value}
            </p>
            <p className={`mt-3 text-xs leading-5 ${card.error ? 'text-red-300/80' : 'text-ink-500'}`}>
              {card.note}
            </p>
          </article>
        ))}
      </section>

      <div className="grid items-start gap-5 2xl:grid-cols-[minmax(300px,.78fr)_minmax(0,1.55fr)]">
        <section className="rounded-2xl border border-white/[.07] bg-[#0a1622]/85 p-5 shadow-[0_14px_38px_rgba(0,0,0,.15)] sm:p-6">
          <div className="mb-5">
            <p className="text-[10px] font-bold tracking-[.2em] text-accent uppercase">
              Workspace
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-white">
              Manage content
            </h2>
            <p className="mt-1 text-xs leading-5 text-ink-500">
              Jump straight to a task.
            </p>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 2xl:grid-cols-1">
            {QUICK_ACTIONS.map((action) => (
              <Link
                key={action.to}
                to={action.to}
                className="group flex min-w-0 items-center gap-3 rounded-xl border border-white/[.06] bg-[#07111b]/80 p-3 transition hover:border-white/[.13] hover:bg-white/[.035] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <span
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border text-[9px] font-extrabold tracking-wider ${action.tone}`}
                  aria-hidden="true"
                >
                  {action.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ink-100 transition group-hover:text-white">
                    {action.title}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-ink-500">
                    {action.description}
                  </span>
                </span>
                <span
                  className="text-lg text-ink-500 transition group-hover:translate-x-0.5 group-hover:text-accent"
                  aria-hidden="true"
                >
                  →
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="min-w-0 rounded-2xl border border-white/[.07] bg-[#0a1622]/85 p-5 shadow-[0_14px_38px_rgba(0,0,0,.15)] sm:p-6">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold tracking-[.2em] text-cyan-300 uppercase">
                External news feed
              </p>
              <h2 className="mt-1 font-display text-xl font-bold text-white">
                Cloudflare Worker
              </h2>
              <p className="mt-1 text-xs leading-5 text-ink-500">
                The public dashboard fetches news from this API; fetched
                articles are not written to Firestore.
              </p>
            </div>
          </div>
          {newsQuery.isError && (
            <p
              className="mb-3 rounded-lg border border-red-500/20 bg-red-500/[.06] px-3 py-2 text-xs text-red-200"
              role="alert"
            >
              {newsQuery.error instanceof Error
                ? newsQuery.error.message
                : 'Cloudflare news could not be loaded.'}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-300">
              {newsQuery.isPending
                ? 'Checking the Worker feed…'
                : newsQuery.isError
                  ? 'Worker feed status is unavailable.'
                  : `${newsQuery.data?.length ?? 0} recent article(s) available.`}
            </p>
            <button
              type="button"
              onClick={() => void newsQuery.refetch()}
              className="rounded-full border border-line px-4 py-2 text-sm text-ink-200 hover:text-accent"
            >
              Refresh status
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
