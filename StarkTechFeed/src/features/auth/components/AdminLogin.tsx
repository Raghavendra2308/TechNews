import { useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { appDb } from '../../../shared/database/db'
import { ADMIN_SESSION_QUERY_KEY, useAdminAuth } from '../hooks/useAdminAuth'
import { adminLoginSchema } from '../schemas/auth.schema'
import {
  getFirebaseAuthErrorMessage,
  loginAdmin,
  restoreAdminSession,
} from '../services/firebaseAuthService'

const getRedirectPath = (state: unknown): string => {
  if (
    typeof state === 'object' &&
    state !== null &&
    'from' in state &&
    typeof state.from === 'string' &&
    state.from.startsWith('/admin/') &&
    state.from !== '/admin/login'
  ) {
    return state.from
  }
  return '/admin/dashboard'
}

export function AdminLogin() {
  const authQuery = useAdminAuth()
  const queryClient = useQueryClient()
  const location = useLocation()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [busy, setBusy] = useState(false)

  if (authQuery.data?.session) return <Navigate to="/admin/dashboard" replace />

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMessage('')
    const parsed = adminLoginSchema.safeParse({ email, password })
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? 'Enter valid login details.')
      return
    }
    setBusy(true)
    try {
      await loginAdmin(appDb, parsed.data.email, parsed.data.password)
      queryClient.setQueryData(ADMIN_SESSION_QUERY_KEY, {
        session: await restoreAdminSession(appDb),
      })
      setPassword('')
      navigate(getRedirectPath(location.state), { replace: true })
    } catch (error) {
      setErrorMessage(getFirebaseAuthErrorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-ink-950 p-6">
      <section className="w-full max-w-md rounded-2xl border border-line bg-ink-900/80 p-8">
        <Link to="/" className="flex items-center gap-3 no-underline">
          <img src="/starktechfeed-logo.png" alt="StarKTechFeed" className="h-9 w-auto" />
        </Link>
        <p className="mt-6 text-xs font-bold tracking-[0.14em] text-accent">ADMIN WORKSPACE</p>
        <h1 className="mt-1 font-display text-3xl text-ink-50">Sign in</h1>
        <p className="mt-2 text-sm text-ink-400">Sign in with the designated Firebase administrator account.</p>
        {errorMessage && <p className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200" role="alert">{errorMessage}</p>}
        <form className="mt-6 grid gap-4" onSubmit={(event) => void handleSubmit(event)}>
          <label className="grid gap-1 text-sm text-ink-200">Email address
            <input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required className="rounded-lg border border-line bg-ink-850 px-3 py-2 text-ink-50 outline-none focus:border-accent/60" />
          </label>
          <label className="grid gap-1 text-sm text-ink-200">Password
            <input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required className="rounded-lg border border-line bg-ink-850 px-3 py-2 text-ink-50 outline-none focus:border-accent/60" />
          </label>
          <button type="submit" disabled={busy || !email.trim() || !password} className="mt-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-ink-950 hover:bg-accent-strong disabled:opacity-50">
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="mt-6 text-xs text-ink-500">The administrator account is verified through Firebase Authentication.</p>
        <Link className="mt-4 inline-block text-sm text-accent hover:underline" to="/">Back to the dashboard</Link>
      </section>
    </main>
  )
}
