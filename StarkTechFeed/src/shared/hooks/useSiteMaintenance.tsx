import { useQueryClient } from '@tanstack/react-query'
import {
  createContext,
  useCallback,
  useContext,
  type PropsWithChildren,
} from 'react'
import {
  readCloudSiteMaintenance,
  subscribeCloudSiteMaintenance,
  updateCloudSiteMaintenance,
} from '../firebase/siteMaintenanceRepository'
import type { SiteMaintenanceState } from '../firebase/siteMaintenanceState'
import { useFirestoreLiveQuery } from './useFirestoreLiveQuery'

export const SITE_MAINTENANCE_QUERY_KEY = [
  'settings',
  'site-maintenance',
] as const

const useSiteMaintenanceValue = () => {
  const queryClient = useQueryClient()
  const listen = useCallback(
    (next: (state: SiteMaintenanceState) => void, error: (error: Error) => void) =>
      subscribeCloudSiteMaintenance(next, error),
    [],
  )
  const query = useFirestoreLiveQuery(
    SITE_MAINTENANCE_QUERY_KEY,
    readCloudSiteMaintenance,
    listen,
  )

  const setEnabled = useCallback(
    async (enabled: boolean): Promise<void> => {
      await updateCloudSiteMaintenance(enabled)
      await queryClient.invalidateQueries({
        queryKey: SITE_MAINTENANCE_QUERY_KEY,
      })
    },
    [queryClient],
  )

  return { ...query, setEnabled }
}

type SiteMaintenanceContextValue = ReturnType<
  typeof useSiteMaintenanceValue
>

const SiteMaintenanceContext =
  createContext<SiteMaintenanceContextValue | null>(null)

export function SiteMaintenanceProvider({
  children,
}: PropsWithChildren) {
  const value = useSiteMaintenanceValue()
  return (
    <SiteMaintenanceContext.Provider value={value}>
      {children}
    </SiteMaintenanceContext.Provider>
  )
}

export const useSiteMaintenance = (): SiteMaintenanceContextValue => {
  const value = useContext(SiteMaintenanceContext)
  if (!value) {
    throw new Error('SiteMaintenanceProvider is missing from the app tree.')
  }
  return value
}
