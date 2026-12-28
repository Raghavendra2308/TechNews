import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { appDb } from '../database/db'

export const useAssetUrl = (
  assetId: number | null,
): { url: string | null; mimeType: string | null } => {
  const recordQuery = useQuery({
    queryKey: ['asset', assetId],
    enabled: assetId !== null,
    staleTime: Number.POSITIVE_INFINITY,
    queryFn: async () =>
      assetId === null ? null : await appDb.assets.get(assetId),
  })
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    const blob = recordQuery.data?.blob
    if (!blob) {
      setUrl(null)
      return
    }
    const objectUrl = URL.createObjectURL(blob)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [recordQuery.data?.blob])

  return {
    url,
    mimeType: recordQuery.data?.mimeType ?? null,
  }
}
