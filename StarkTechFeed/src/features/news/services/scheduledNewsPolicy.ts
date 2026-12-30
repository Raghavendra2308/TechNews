export const DEFAULT_SCHEDULED_REFRESH_MINUTES = 30
export const MIN_SCHEDULED_REFRESH_MINUTES = 30

export const parseScheduledRefreshMinutes = (value: unknown): number => {
  if (value === 15 || value === 30 || value === 60) return value
  return DEFAULT_SCHEDULED_REFRESH_MINUTES
}

export const isScheduledFetchDue = (
  now: Date,
  lastRunAt: string | null,
  refreshMinutes: number,
  force = false,
): boolean => {
  if (force || lastRunAt === null) return true
  const lastRun = Date.parse(lastRunAt)
  if (Number.isNaN(lastRun)) {
    throw new Error('The saved scheduled news run time is invalid.')
  }
  const effectiveInterval = Math.max(
    refreshMinutes,
    MIN_SCHEDULED_REFRESH_MINUTES,
  )
  return now.getTime() - lastRun >= effectiveInterval * 60_000
}
