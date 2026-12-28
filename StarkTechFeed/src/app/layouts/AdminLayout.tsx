import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAdminAuth } from '../../features/auth/hooks/useAdminAuth'

const NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Overview' },
  { to: '/admin/events', label: 'Office events' },
  { to: '/admin/birthdays', label: 'Birthdays' },
  { to: '/admin/imports', label: 'Excel import' },
  { to: '/admin/data', label: 'Data management' },
  { to: '/admin/settings', label: 'Settings' },
] as const

export function AdminLayout() {
  const navigate = useNavigate()
  const auth = useAdminAuth()

  return (
    <div className="admin-console min-h-dvh bg-ink-950 text-ink-50 lg:flex">
      <aside className="admin-sidebar flex shrink-0 flex-col gap-5 border-b border-white/[.07] bg-[#07121d]/90 p-4 backdrop-blur-xl sm:p-5 lg:sticky lg:top-0 lg:h-dvh lg:w-[290px] lg:border-b-0 lg:border-r lg:px-6 lg:py-7">
        <div className="flex items-center justify-between gap-3">
          <a href="/" aria-label="Back to the StarKTechFeed dashboard">
            <img
              src="/techfeed-logo.svg"
              alt="StarKTechFeed"
              className="h-10 w-auto max-w-[190px] object-contain"
            />
          </a>
          <span className="rounded-full border border-accent/25 bg-accent/10 px-3 py-1 text-[10px] font-bold tracking-[.16em] text-accent-soft uppercase">
            Admin
          </span>
        </div>

        <p className="hidden text-[10px] font-semibold tracking-[.22em] text-ink-500 uppercase lg:block">
          Workspace navigation
        </p>

        <nav className="admin-nav flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0" aria-label="Admin sections">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `group flex shrink-0 items-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                  isActive
                    ? 'border-accent/40 bg-gradient-to-r from-accent/20 to-cyan-400/[.06] text-white shadow-[inset_3px_0_0_#22c55e,0_8px_24px_rgba(0,0,0,.14)]'
                    : 'border-transparent bg-transparent text-ink-300 hover:border-white/[.08] hover:bg-white/[.04] hover:text-white'
                }`
              }
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-55 transition group-hover:opacity-100" aria-hidden="true" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="admin-account mt-auto flex min-w-0 items-center gap-3 rounded-2xl border border-white/[.07] bg-white/[.03] p-3 lg:grid lg:gap-3 lg:p-4">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-accent/25 to-cyan-400/10 text-sm font-bold text-accent-soft" aria-hidden="true">
            {(auth.data?.session?.email?.[0] ?? 'A').toUpperCase()}
          </span>
          <span className="min-w-0 flex-1 truncate text-xs text-ink-300 lg:text-ink-400">
            {auth.data?.session?.email ?? ''}
          </span>
          <button
            type="button"
            onClick={() => {
              auth.signOut()
              navigate('/admin/login', { replace: true })
            }}
            className="shrink-0 rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold text-ink-200 transition hover:border-red-400/30 hover:bg-red-400/10 hover:text-red-200 lg:w-full lg:text-sm"
          >
            Sign out
          </button>
        </div>
      </aside>

      <main className="admin-main min-w-0 flex-1 px-4 py-6 sm:px-6 lg:overflow-y-auto lg:px-10 lg:py-9 xl:px-14">
        <div className="mx-auto w-full max-w-[1500px]">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
