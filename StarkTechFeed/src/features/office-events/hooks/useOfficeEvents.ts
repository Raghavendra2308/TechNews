import { useCallback, useMemo } from 'react'
import { useFirestoreLiveQuery } from '../../../shared/hooks/useFirestoreLiveQuery'
import type { CloudOfficeEventRecord } from '../../../shared/firebase/cloudSchema'
import {
  listAdminEvents,
  listPublishedUpcomingEvents,
  OFFICE_EVENTS_QUERY_KEYS,
  subscribeAdminEvents,
  subscribePublishedUpcomingEvents,
} from '../repositories/officeEventCloudRepository'

const getDayKey = (): string => {
  const now = new Date()
  const month = `${now.getMonth() + 1}`.padStart(2, '0')
  const day = `${now.getDate()}`.padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

export const useOfficeEvents = () => {
  const dayKey = getDayKey()
  const queryKey = useMemo(
    () => [...OFFICE_EVENTS_QUERY_KEYS.public, dayKey] as const,
    [dayKey],
  )
  const listen = useCallback(
    (
      next: (records: CloudOfficeEventRecord[]) => void,
      error: (error: Error) => void,
    ) => subscribePublishedUpcomingEvents(next, error),
    [],
  )
  return useFirestoreLiveQuery(
    queryKey,
    listPublishedUpcomingEvents,
    listen,
    { refetchInterval: 60_000 },
  )
}

export const useAdminOfficeEvents = () => {
  const listen = useCallback(
    (
      next: (records: CloudOfficeEventRecord[]) => void,
      error: (error: Error) => void,
    ) => subscribeAdminEvents(next, error),
    [],
  )
  return useFirestoreLiveQuery(
    OFFICE_EVENTS_QUERY_KEYS.admin,
    listAdminEvents,
    listen,
  )
}
