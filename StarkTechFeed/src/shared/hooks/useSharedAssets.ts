import { useCallback, useMemo } from 'react'
import { useFirestoreLiveQuery } from './useFirestoreLiveQuery'
import type { StoredAssetKind } from '../database/schema'
import type { CloudAssetRecord } from '../firebase/cloudSchema'
import {
  listSharedAssets,
  subscribeSharedAssets,
} from '../firebase/assetsCloudRepository'

export const useSharedAssets = (
  kind: StoredAssetKind,
  ownerId: string | null,
) => {
  const queryKey = useMemo(
    () => ['assets', kind, ownerId] as const,
    [kind, ownerId],
  )
  const queryFn = useCallback(
    () => ownerId ? listSharedAssets(kind, ownerId) : Promise.resolve([]),
    [kind, ownerId],
  )
  const listen = useCallback(
    (
      next: (records: CloudAssetRecord[]) => void,
      error: (error: Error) => void,
    ) =>
      ownerId
        ? subscribeSharedAssets(kind, ownerId, next, error)
        : () => undefined,
    [kind, ownerId],
  )
  return useFirestoreLiveQuery(queryKey, queryFn, listen, {
    enabled: ownerId !== null,
    staleTime: Number.POSITIVE_INFINITY,
  })
}
