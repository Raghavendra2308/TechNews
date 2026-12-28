const HOUR_MS = 60 * 60 * 1_000

// Add each user-supplied background here in display order.
export const DASHBOARD_BACKGROUND_IMAGES = [
  '/dashboard-background-01.png',
  '/dashboard-background-02.png',
] as const

export const getHourlyDashboardBackground = (now = Date.now()): string => {
  const hourIndex = Math.floor(now / HOUR_MS) % DASHBOARD_BACKGROUND_IMAGES.length
  return DASHBOARD_BACKGROUND_IMAGES[hourIndex] ?? DASHBOARD_BACKGROUND_IMAGES[0]
}

export const getMillisecondsUntilNextBackground = (now = Date.now()): number =>
  HOUR_MS - (now % HOUR_MS)
