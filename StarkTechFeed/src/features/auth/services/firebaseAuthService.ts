import {
  browserLocalPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth'
import { firebaseAuth, firebaseConfigured } from '../firebase/firebase'
import type { AppDatabase } from '../../../shared/database/db'
import {
  ABSOLUTE_SESSION_TTL_MS,
  IDLE_SESSION_TTL_MS,
} from '../../../shared/constants/appConfig'
import { FirebaseError } from 'firebase/app'

const SESSION_STORAGE_KEY = 'starktechfeed.firebase-session.v1'
const LEGACY_SESSION_KEYS = [
  'starktechfeed.admin-session.v1',
  'starktechfeed.admin-session.v2',
  'starktechfeed.login-cooldown.v1',
] as const
const SESSION_PREFIX = 'firebase.session.'
export const LOGOUT_CHANNEL = 'starktechfeed.firebase-auth'

export interface AdminSession {
  id: string
  uid: string
  email: string
  createdAtMs: number
  lastActivityAtMs: number
  absoluteExpiresAtMs: number
  idleExpiresAtMs: number
}

const createSessionId = (): string => {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(32))
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

interface LocalSessionRecord {
  id: string
  uid: string
  revoked: boolean
  createdAtMs: number
  absoluteExpiresAtMs: number
}

const getConfiguredAdminUid = (): string | null => {
  const uid = import.meta.env.VITE_FIREBASE_ADMIN_UID?.trim()
  return uid ? uid : null
}

export const isFirebaseConfigured = (): boolean => firebaseConfigured

export const getFirebaseAuthErrorMessage = (error: unknown): string => {
  if (error instanceof FirebaseError) {
    if (
      error.code === 'auth/invalid-credential' ||
      error.code === 'auth/wrong-password' ||
      error.code === 'auth/user-not-found'
    ) {
      return 'Invalid admin email or password.'
    }
    if (
      error.code === 'auth/network-request-failed' ||
      error.code === 'auth/timeout'
    ) {
      return 'Network error. Check your connection and try again.'
    }
    if (error.code === 'auth/too-many-requests') {
      return 'Sign-in is temporarily paused. Please try again later.'
    }
  }
  return 'Sign-in could not be completed.'
}

export const getAdminUid = (): string | null => getConfiguredAdminUid()

export const isAdminUser = (user: User | null): boolean => {
  const adminUid = getConfiguredAdminUid()
  return Boolean(user && adminUid && user.uid === adminUid)
}

const clearLegacyLocalCredentialData = async (
  database: AppDatabase,
): Promise<void> => {
  for (const key of LEGACY_SESSION_KEYS) {
    sessionStorage.removeItem(key)
  }
  await database.settings.delete('admin.credential')
}

export const loginAdmin = async (
  database: AppDatabase,
  email: string,
  password: string,
): Promise<AdminSession> => {
  if (!firebaseConfigured || !firebaseAuth) {
    throw new Error('Firebase Authentication is not configured.')
  }
  await setPersistence(firebaseAuth, browserLocalPersistence)
  const result = await signInWithEmailAndPassword(
    firebaseAuth,
    email.trim(),
    password,
  )
  if (!isAdminUser(result.user)) {
    await signOut(firebaseAuth)
    throw new Error('This Firebase account is not the designated administrator.')
  }

  await clearLegacyLocalCredentialData(database)
  const now = Date.now()
  const session: AdminSession = {
    id: createSessionId(),
    uid: result.user.uid,
    email: result.user.email ?? email.trim().toLowerCase(),
    createdAtMs: now,
    lastActivityAtMs: now,
    absoluteExpiresAtMs: now + ABSOLUTE_SESSION_TTL_MS,
    idleExpiresAtMs: now + IDLE_SESSION_TTL_MS,
  }
  await database.settings.put({
    key: `${SESSION_PREFIX}${session.id}`,
    value: JSON.stringify({
      id: session.id,
      uid: session.uid,
      revoked: false,
      createdAtMs: session.createdAtMs,
      absoluteExpiresAtMs: session.absoluteExpiresAtMs,
    } satisfies LocalSessionRecord),
  })
  sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
  return session
}

export const restoreAdminSession = async (
  database: AppDatabase,
): Promise<AdminSession | null> => {
  if (!firebaseConfigured || !firebaseAuth) return null
  const user = firebaseAuth.currentUser
  if (!user || !isAdminUser(user)) return null

  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY)
    if (!raw) {
      const now = Date.now()
      const session: AdminSession = {
        id: createSessionId(),
        uid: user.uid,
        email: user.email ?? '',
        createdAtMs: now,
        lastActivityAtMs: now,
        absoluteExpiresAtMs: now + ABSOLUTE_SESSION_TTL_MS,
        idleExpiresAtMs: now + IDLE_SESSION_TTL_MS,
      }
      await database.settings.put({
        key: `${SESSION_PREFIX}${session.id}`,
        value: JSON.stringify({
          id: session.id,
          uid: session.uid,
          revoked: false,
          createdAtMs: session.createdAtMs,
          absoluteExpiresAtMs: session.absoluteExpiresAtMs,
        } satisfies LocalSessionRecord),
      })
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
      return session
    }

    const session = JSON.parse(raw) as Partial<AdminSession>
    if (
      typeof session.id !== 'string' ||
      typeof session.uid !== 'string' ||
      typeof session.email !== 'string' ||
      typeof session.createdAtMs !== 'number' ||
      typeof session.lastActivityAtMs !== 'number' ||
      typeof session.absoluteExpiresAtMs !== 'number' ||
      typeof session.idleExpiresAtMs !== 'number'
    ) {
      await logoutAdmin(database)
      return null
    }
    if (session.uid !== user.uid || !isAdminUser(user)) {
      await logoutAdmin(database)
      return null
    }

    const record = await database.settings.get(`${SESSION_PREFIX}${session.id}`)
    if (!record) {
      await logoutAdmin(database)
      return null
    }
    const registry = JSON.parse(record.value) as Partial<LocalSessionRecord>
    if (registry.revoked !== false) {
      await logoutAdmin(database)
      return null
    }

    const now = Date.now()
    if (
      session.absoluteExpiresAtMs <= now ||
      session.idleExpiresAtMs <= now
    ) {
      await logoutAdmin(database)
      return null
    }

    const refreshed: AdminSession = {
      ...session,
      email: user.email ?? session.email,
      lastActivityAtMs: now,
      idleExpiresAtMs: now + IDLE_SESSION_TTL_MS,
    } as AdminSession
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(refreshed))
    return refreshed
  } catch {
    await logoutAdmin(database)
    return null
  }
}

export const logoutAdmin = async (
  database: AppDatabase,
): Promise<void> => {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY)
    if (raw) {
      const session = JSON.parse(raw) as Partial<AdminSession>
      if (typeof session.id === 'string') {
        const key = `${SESSION_PREFIX}${session.id}`
        const record = await database.settings.get(key)
        if (record) {
          const registry = JSON.parse(record.value) as Partial<LocalSessionRecord>
          await database.settings.put({
            key,
            value: JSON.stringify({
              ...registry,
              revoked: true,
            }),
          })
        }
      }
    }
  } catch {
    // Firebase sign-out still runs if local registry cleanup fails.
  }
  sessionStorage.removeItem(SESSION_STORAGE_KEY)
  for (const key of LEGACY_SESSION_KEYS) sessionStorage.removeItem(key)
  if (firebaseAuth) await signOut(firebaseAuth)
  if (typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel(LOGOUT_CHANNEL)
    channel.postMessage({ type: 'logout' })
    channel.close()
  }
}

export const revokeAllAdminSessions = async (
  database: AppDatabase,
): Promise<void> => {
  const records = await database.settings
    .where('key')
    .startsWith(SESSION_PREFIX)
    .toArray()
  await database.transaction('rw', database.settings, async () => {
    for (const record of records) {
      try {
        const session = JSON.parse(record.value) as Partial<LocalSessionRecord>
        await database.settings.put({
          key: record.key,
          value: JSON.stringify({ ...session, revoked: true }),
        })
      } catch {
        await database.settings.delete(record.key)
      }
    }
  })
}

export const requireAdminAuthorization = async (
  database: AppDatabase,
): Promise<AdminSession> => {
  const session = await restoreAdminSession(database)
  if (!session) throw new Error('Admin authorization is required.')
  return session
}

export const observeAdminAuth = (
  callback: (user: User | null) => void,
): (() => void) =>
  firebaseAuth
    ? onAuthStateChanged(firebaseAuth, callback)
    : () => undefined
