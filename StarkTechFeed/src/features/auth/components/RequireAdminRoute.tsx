import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAdminAuth } from '../hooks/useAdminAuth'

export function RequireAdminRoute() {
  const authQuery = useAdminAuth()
  const location = useLocation()

  if (authQuery.isPending) {
    return (
      <main className="grid min-h-dvh place-items-center bg-ink-950 p-8 text-ink-300">
        Checking your admin session…
      </main>
    )
  }
  if (authQuery.isError) {
    return (
      <main className="grid min-h-dvh place-items-center bg-ink-950 p-8 text-red-200">
        Firebase Authentication or the local session is unavailable.
      </main>
    )
  }
  if (!authQuery.data?.session) {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{ from: location.pathname }}
      />
    )
  }

  return <Outlet />
}
