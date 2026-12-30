import { initializeApp, getApps, type FirebaseApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'
import { getFirestore, type Firestore } from 'firebase/firestore'

const apiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim()
const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim()
const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim()
const appId = import.meta.env.VITE_FIREBASE_APP_ID?.trim()
const messagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim()

export const firebaseConfigured = Boolean(
  apiKey &&
  authDomain &&
  projectId &&
  appId &&
  import.meta.env.VITE_FIREBASE_ADMIN_UID?.trim(),
)

let app: FirebaseApp | null = null
if (firebaseConfigured) {
  app =
    getApps()[0] ??
    initializeApp({
      apiKey,
      authDomain,
      projectId,
      appId,
      messagingSenderId,
    })
}

export const firebaseApp = app
export const firebaseAuth: Auth | null = app ? getAuth(app) : null
export const firebaseFirestore: Firestore | null = app
  ? getFirestore(app)
  : null
