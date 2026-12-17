/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string
  readonly VITE_NEWS_REFRESH_INTERVAL_MS?: string
  readonly VITE_FEATURE_ROTATION_INTERVAL_MS?: string
  readonly VITE_LATEST_ROTATION_INTERVAL_MS?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
