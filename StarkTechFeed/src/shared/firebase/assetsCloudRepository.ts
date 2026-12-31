import {
  deleteDoc,
  getDoc,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import type { StoredAssetKind } from '../database/schema'
import type { CloudAssetRecord } from './cloudSchema'
import { requireCloudAdmin } from './adminAccess'
import {
  documentRef,
  getCollectionRecords,
  listenToCollection,
  requireFirestore,
  withoutDocumentId,
} from './cloudStore'
import { validateImageFile } from '../database/assetsRepository'
import {
  compressImageFile,
  validateCompressedImage,
} from '../utils/compressImage'

const DELETE_BATCH_SIZE = 450

export const addSharedAsset = async (input: {
  kind: StoredAssetKind
  ownerId: string
  file: File
  assetId?: string
}): Promise<CloudAssetRecord> => {
  await requireCloudAdmin()
  const validationError = validateImageFile(input.file)
  if (validationError) throw new Error(validationError)
  if (!input.ownerId.trim()) throw new Error('Invalid asset owner.')

  const compressed = await compressImageFile(input.file, input.kind)
  const payloadError = validateCompressedImage(
    compressed.imageData,
    compressed.mimeType,
    compressed.sizeBytes,
  )
  if (payloadError) throw new Error(payloadError)

  const record: CloudAssetRecord = {
    id: input.assetId ?? crypto.randomUUID(),
    kind: input.kind,
    ownerId: input.ownerId,
    originalName: input.file.name.slice(0, 255),
    mimeType: compressed.mimeType,
    sizeBytes: compressed.sizeBytes,
    imageData: compressed.imageData,
    createdAt: new Date().toISOString(),
  }
  await setDoc(
    documentRef('assets', record.id),
    withoutDocumentId(record),
  )
  return record
}

export const listSharedAssets = async (
  kind: StoredAssetKind,
  ownerId: string,
): Promise<CloudAssetRecord[]> => {
  const records = await getCollectionRecords<CloudAssetRecord>('assets', [
    where('ownerId', '==', ownerId),
  ])
  return records
    .filter((record) => record.kind === kind)
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
}

export const subscribeSharedAssets = (
  kind: StoredAssetKind,
  ownerId: string,
  next: (records: CloudAssetRecord[]) => void,
  error: (error: Error) => void,
) =>
  listenToCollection<CloudAssetRecord>(
    'assets',
    [where('ownerId', '==', ownerId)],
    (records) =>
      next(
        records
          .filter((record) => record.kind === kind)
          .sort((left, right) => left.createdAt.localeCompare(right.createdAt)),
      ),
    error,
  )

export const deleteSharedAsset = async (assetId: string): Promise<void> => {
  await requireCloudAdmin()
  await deleteDoc(documentRef('assets', assetId))
}

export const deleteSharedAssetsForOwner = async (
  kind: StoredAssetKind,
  ownerId: string,
): Promise<void> => {
  await requireCloudAdmin()
  const records = await listSharedAssets(kind, ownerId)
  for (
    let offset = 0;
    offset < records.length;
    offset += DELETE_BATCH_SIZE
  ) {
    const batch = writeBatch(requireFirestore())
    for (const record of records.slice(offset, offset + DELETE_BATCH_SIZE)) {
      batch.delete(documentRef('assets', record.id))
    }
    await batch.commit()
  }
}

export const hasSharedAsset = async (assetId: string): Promise<boolean> => {
  const snapshot = await getDoc(documentRef('assets', assetId))
  return (
    snapshot.exists() &&
    typeof snapshot.data().imageData === 'string' &&
    snapshot.data().imageData.length > 0
  )
}
