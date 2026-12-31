import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FirebaseError } from 'firebase/app'

vi.mock('../../src/features/auth/firebase/firebase', () => ({
  firebaseConfigured: true,
  firebaseAuth: {
    currentUser: null,
  },
}))

vi.mock('firebase/auth', () => ({
  browserLocalPersistence: {},
  setPersistence: vi.fn(async () => undefined),
  signInWithEmailAndPassword: vi.fn(async () => ({
    user: {
      uid: 'admin-test-uid',
      email: 'admin@example.com',
    },
  })),
  signOut: vi.fn(async () => undefined),
  onAuthStateChanged: vi.fn(() => () => undefined),
}))

import {
  getFirebaseAuthErrorMessage,
  isAdminUser,
} from '../../src/features/auth/services/firebaseAuthService'

describe('Firebase administrator authorization', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_FIREBASE_ADMIN_UID', 'admin-test-uid')
  })

  it('accepts only the designated Firebase UID', () => {
    expect(
      isAdminUser({
        uid: 'admin-test-uid',
        email: 'admin@example.com',
      } as never),
    ).toBe(true)
    expect(
      isAdminUser({
        uid: 'other-test-uid',
        email: 'other@example.com',
      } as never),
    ).toBe(false)
  })

  it('recognizes the configured administrator UID', () => {
    vi.stubEnv(
      'VITE_FIREBASE_ADMIN_UID',
      '8bWms53RvAaeAdsf2McSGRjiVvC3',
    )
    expect(
      isAdminUser({
        uid: '8bWms53RvAaeAdsf2McSGRjiVvC3',
        email: 'admin@example.com',
      } as never),
    ).toBe(true)
  })

  it('maps invalid credentials to a generic login message', () => {
    const error = new FirebaseError(
      'auth/invalid-credential',
      'Firebase rejected the credential',
    )
    expect(getFirebaseAuthErrorMessage(error)).toBe(
      'Invalid admin email or password.',
    )
  })

  it('maps network failures to a network-safe message', () => {
    const error = new FirebaseError(
      'auth/network-request-failed',
      'Network unavailable',
    )
    expect(getFirebaseAuthErrorMessage(error)).toContain('Network error')
  })

  it('provides no registration or account creation API', async () => {
    const authModule = await import(
      '../../src/features/auth/services/firebaseAuthService'
    )
    expect('registerAdmin' in authModule).toBe(false)
  })
})
