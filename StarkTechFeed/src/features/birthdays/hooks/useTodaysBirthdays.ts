import { useQuery } from '@tanstack/react-query'
import { appDb } from '../../../shared/database/db'
import { getLocalDateKey } from '../../../shared/utils/time'
import {
  BIRTHDAYS_QUERY_KEYS,
  findBirthdaysOnDate,
} from '../repositories/birthdayRepository'

/** Recomputes shortly after local midnight so the card never goes stale. */
const getNextMidnightDelay = (): number => {
  const now = new Date()
  const nextMidnight = new Date(now)
  nextMidnight.setHours(24, 0, 5, 0)
  return Math.max(nextMidnight.getTime() - now.getTime(), 30_000)
}

export const useTodaysBirthdays = () =>
  useQuery({
    queryKey: [...BIRTHDAYS_QUERY_KEYS.today, getLocalDateKey()],
    queryFn: async () =>
      findBirthdaysOnDate(appDb, getLocalDateKey()),
    staleTime: 60_000,
    refetchInterval: getNextMidnightDelay(),
    retry: false,
  })
