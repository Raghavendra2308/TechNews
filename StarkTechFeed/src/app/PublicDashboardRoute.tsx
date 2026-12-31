import { Dashboard } from '../features/news/components/Dashboard'
import { useSiteMaintenance } from '../shared/hooks/useSiteMaintenance'

type AvailabilityState = 'checking' | 'maintenance' | 'unavailable'

function AvailabilityPage({
  state,
  onRetry,
}: {
  state: AvailabilityState
  onRetry?: () => void
}) {
  const copy = {
    checking: {
      eyebrow: 'STAR K TECHFEED',
      title: 'Checking service status',
      description: 'Please wait while we connect to the live dashboard.',
    },
    maintenance: {
      eyebrow: 'TEMPORARILY UNAVAILABLE',
      title: 'We’ll be back shortly',
      description: 'The dashboard is temporarily unavailable while maintenance is in progress.',
    },
    unavailable: {
      eyebrow: 'SERVICE UNAVAILABLE',
      title: 'We can’t load the dashboard right now',
      description: 'Please check your connection and try again shortly.',
    },
  }[state]

  return (
    <main className="grid min-h-dvh place-items-center bg-ink-950 px-5 py-10 text-ink-50">
      <section
        className="w-full max-w-xl rounded-3xl border border-white/10 bg-ink-900/80 p-8 text-center shadow-2xl sm:p-12"
        role={state === 'checking' ? 'status' : 'alert'}
        aria-live="polite"
      >
        <img
          className="mx-auto mb-8 h-10 w-auto max-w-[190px] object-contain"
          src="/techfeed-logo.svg"
          alt="StarKTechFeed"
        />
        <p className="text-xs font-bold tracking-[.2em] text-accent uppercase">
          {copy.eyebrow}
        </p>
        <h1 className="mt-4 font-display text-3xl font-bold tracking-tight sm:text-4xl">
          {copy.title}
        </h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-ink-300 sm:text-base">
          {copy.description}
        </p>
        {state === 'checking' && (
          <span
            className="mx-auto mt-7 block h-8 w-8 animate-spin rounded-full border-2 border-white/15 border-t-accent"
            aria-hidden="true"
          />
        )}
        {state === 'unavailable' && onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-7 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-ink-950 transition hover:bg-accent-soft"
          >
            Try again
          </button>
        )}
      </section>
    </main>
  )
}

export function PublicDashboardRoute() {
  const maintenance = useSiteMaintenance()

  if (maintenance.isPending) {
    return <AvailabilityPage state="checking" />
  }
  if (maintenance.isError || !maintenance.data) {
    return (
      <AvailabilityPage
        state="unavailable"
        onRetry={() => void maintenance.refetch()}
      />
    )
  }
  if (maintenance.data.enabled) {
    return <AvailabilityPage state="maintenance" />
  }
  return <Dashboard />
}
