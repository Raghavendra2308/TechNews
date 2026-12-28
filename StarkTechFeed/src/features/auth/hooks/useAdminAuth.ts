import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect } from 'react'
import { appDb } from '../../../shared/database/db'
import {
  LOGOUT_CHANNEL,
  logoutAdmin,
  observeAdminAuth,
  restoreAdminSession,
} from '../services/firebaseAuthService'

export const ADMIN_SESSION_QUERY_KEY = ['auth', 'admin-session'] as const

export const useAdminAuth = () => {
  const queryClient = useQueryClient()
  const query = useQuery({
    queryKey: ADMIN_SESSION_QUERY_KEY,
    queryFn: async () => ({
      session: await restoreAdminSession(appDb),
    }),
    retry: false,
    staleTime: 30_000,
  })

  const signOut = useCallback(() => {
    void logoutAdmin(appDb)
    queryClient.setQueryData(ADMIN_SESSION_QUERY_KEY, {
      session: null,
    })
  }, [queryClient])

  useEffect(() => {
    const unsubscribeAuth = observeAdminAuth(() => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_SESSION_QUERY_KEY })
    })
    const handleStorage = (event: StorageEvent) => {
      if (
        event.key === 'starktechfeed.admin-session.v1' ||
        event.key === 'starktechfeed.admin-session.v2'
      ) {
        void queryClient.invalidateQueries({ queryKey: ADMIN_SESSION_QUERY_KEY })
      }
    }
    window.addEventListener('storage', handleStorage)

    const channel =
      typeof BroadcastChannel !== 'undefined'
        ? new BroadcastChannel(LOGOUT_CHANNEL)
        : null
    channel?.addEventListener('message', (event: MessageEvent) => {
      if (event.data?.type === 'logout') {
        queryClient.setQueryData(ADMIN_SESSION_QUERY_KEY, {
          session: null,
        })
      }
    })

    const activityCheck = window.setInterval(() => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_SESSION_QUERY_KEY })
    }, 60_000)

    return () => {
      unsubscribeAuth()
      window.removeEventListener('storage', handleStorage)
      channel?.close()
      window.clearInterval(activityCheck)
    }
  }, [queryClient])

  return { ...query, signOut }
}
