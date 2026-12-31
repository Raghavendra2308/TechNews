import { useCallback, useMemo } from 'react'
import { useFirestoreLiveQuery } from '../../../shared/hooks/useFirestoreLiveQuery'
import { getLocalDateKey } from '../../../shared/utils/time'
import type { CloudBirthdayRecord } from '../../../shared/firebase/cloudSchema'
import {
  BIRTHDAYS_QUERY_KEYS,
  findBirthdaysOnDate,
  listAdminBirthdays,
  subscribeAdminBirthdays,
  subscribeBirthdaysOnDate,
} from '../repositories/birthdayCloudRepository'

const getNextMidnightDelay = (): number => {
  const now = new Date()
  const nextMidnight = new Date(now)
  nextMidnight.setHours(24, 0, 5, 0)
  return Math.max(nextMidnight.getTime() - now.getTime(), 30_000)
}

export const useTodaysBirthdays = () => {
  const dayKey = getLocalDateKey()
  const queryKey = useMemo(
    () => [...BIRTHDAYS_QUERY_KEYS.today, dayKey] as const,
    [dayKey],
  )
  const queryFn = useCallback(() => findBirthdaysOnDate(dayKey), [dayKey])
  const listen = useCallback(
    (
      next: (records: CloudBirthdayRecord[]) => void,
      error: (error: Error) => void,
    ) => subscribeBirthdaysOnDate(dayKey, next, error),
    [dayKey],
  )
  return useFirestoreLiveQuery(queryKey, queryFn, listen, {
    refetchInterval: getNextMidnightDelay(),
  })
}

export const useAdminBirthdays = () => {
  const listen = useCallback(
    (
      next: (records: CloudBirthdayRecord[]) => void,
      error: (error: Error) => void,
    ) => subscribeAdminBirthdays(next, error),
    [],
  )
  return useFirestoreLiveQuery(
    BIRTHDAYS_QUERY_KEYS.admin,
    listAdminBirthdays,
    listen,
  )
}
