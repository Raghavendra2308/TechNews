import type { AppDatabase } from './db'
import type { StoredAssetKind, StoredAssetRecord } from './schema'
import { requireAdminAuthorization } from '../../features/auth/services/firebaseAuthService'

export const SUPPORTED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
])
export const MAX_IMAGE_SIZE_BYTES = 5 * 1_024 * 1_024

export const validateImageFile = (file: File): string | null => {
  if (!SUPPORTED_IMAGE_TYPES.has(file.type)) {
    return `${file.name} must be a JPEG, PNG, or WebP image.`
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return `${file.name} must be 5 MB or smaller.`
  }
  return null
}

export const addAsset = async (
  database: AppDatabase,
  asset: {
    kind: StoredAssetKind
    ownerId: number
    file: File
  },
): Promise<StoredAssetRecord> => {
  await requireAdminAuthorization(database)
  const validationError = validateImageFile(asset.file)
  if (validationError) throw new Error(validationError)
  if (!Number.isInteger(asset.ownerId) || asset.ownerId <= 0) {
    throw new Error('Invalid asset owner.')
  }
  const record: StoredAssetRecord = {
    kind: asset.kind,
    ownerId: asset.ownerId,
    originalName: asset.file.name,
    mimeType: asset.file.type,
    sizeBytes: asset.file.size,
    blob: asset.file,
    createdAt: new Date().toISOString(),
  }
  const id = await database.assets.add(record)
  return { ...record, id }
}

export const listAssets = (
  database: AppDatabase,
  kind: StoredAssetKind,
  ownerId: number,
): Promise<StoredAssetRecord[]> =>
  database.assets
    .where('[kind+ownerId]')
    .equals([kind, ownerId])
    .toArray()

export const deleteAsset = async (
  database: AppDatabase,
  assetId: number,
): Promise<void> => {
  await requireAdminAuthorization(database)
  await database.assets.delete(assetId)
}

export const deleteAssetsForOwner = async (
  database: AppDatabase,
  kind: StoredAssetKind,
  ownerId: number,
): Promise<void> => {
  await requireAdminAuthorization(database)
  await database.assets
    .where('[kind+ownerId]')
    .equals([kind, ownerId])
    .delete()
}
