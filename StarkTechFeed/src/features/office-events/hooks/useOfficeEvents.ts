import { useQuery } from '@tanstack/react-query'
import { appDb } from '../../../shared/database/db'
import type { OfficeEventRecord } from '../../../shared/database/schema'
import { OFFICE_EVENTS_QUERY_KEYS, listPublishedUpcomingEvents } from '../repositories/officeEventRepository'

export const useOfficeEvents = () =>
  useQuery<OfficeEventRecord[]>({
    queryKey: [...OFFICE_EVENTS_QUERY_KEYS.public, getDayKey()],
    queryFn: () => listPublishedUpcomingEvents(appDb),
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: false,
  })

function getDayKey(): string {
  const now = new Date()
  const month = `${now.getMonth() + 1}`.padStart(2, '0')
  const day = `${now.getDate()}`.padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}
