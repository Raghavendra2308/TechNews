import { useEffect, useState } from 'react'
import { LATEST_BADGE_WINDOW_MS } from '../../../shared/constants/appConfig'

export function LatestBadge({ publishedAt }: { publishedAt: string }) {
  const [now, setNow] = useState(() => Date.now())
  const publishedAtMs = Date.parse(publishedAt)

  useEffect(() => {
    if (!Number.isFinite(publishedAtMs)) return
    const current = Date.now()
    const nextTransitionAt =
      current < publishedAtMs
        ? publishedAtMs
        : publishedAtMs + LATEST_BADGE_WINDOW_MS
    if (nextTransitionAt <= current) return

    const timeout = window.setTimeout(
      () => setNow(Date.now()),
      nextTransitionAt - current,
    )
    return () => window.clearTimeout(timeout)
  }, [now, publishedAtMs])

  const age = now - publishedAtMs
  if (!Number.isFinite(publishedAtMs) || age < 0 || age >= LATEST_BADGE_WINDOW_MS) {
    return null
  }

  return (
    <span className="rounded-full bg-accent/15 px-3 py-1 text-[clamp(11px,0.8vw,14px)] font-bold tracking-[0.12em] text-accent">
      LATEST
    </span>
  )
}
