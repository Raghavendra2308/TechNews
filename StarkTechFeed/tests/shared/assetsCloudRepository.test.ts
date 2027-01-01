import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getCollectionRecords: vi.fn(),
  listenToCollection: vi.fn(),
  where: vi.fn((field: string, operator: string, value: string) => ({
    field,
    operator,
    value,
  })),
}))

vi.mock('firebase/firestore', async (importOriginal) => ({
  ...(await importOriginal()),
  where: mocks.where,
}))

vi.mock('../../src/shared/firebase/cloudStore', () => ({
  documentRef: vi.fn(),
  getCollectionRecords: mocks.getCollectionRecords,
  listenToCollection: mocks.listenToCollection,
  requireFirestore: vi.fn(),
  withoutDocumentId: vi.fn(),
}))

vi.mock('../../src/shared/firebase/adminAccess', () => ({
  requireCloudAdmin: vi.fn(),
}))

import {
  listSharedAssets,
  subscribeSharedAssets,
} from '../../src/shared/firebase/assetsCloudRepository'

const eventImage = {
  id: 'asset-1',
  kind: 'event-image' as const,
  ownerId: 'event-1',
  originalName: 'event.webp',
  mimeType: 'image/webp',
  sizeBytes: 16,
  imageData: 'data:image/webp;base64,abc',
  createdAt: '2027-01-01T00:00:00.000Z',
}

describe('shared event image queries', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getCollectionRecords.mockResolvedValue([eventImage])
    mocks.listenToCollection.mockReturnValue(vi.fn())
  })

  it('filters the initial asset fetch by both owner and kind', async () => {
    await listSharedAssets('event-image', 'event-1')

    expect(mocks.getCollectionRecords).toHaveBeenCalledWith('assets', [
      { field: 'ownerId', operator: '==', value: 'event-1' },
      { field: 'kind', operator: '==', value: 'event-image' },
    ])
  })

  it('filters the live asset listener by both owner and kind', () => {
    subscribeSharedAssets('event-image', 'event-1', vi.fn(), vi.fn())

    expect(mocks.listenToCollection).toHaveBeenCalledWith(
      'assets',
      [
        { field: 'ownerId', operator: '==', value: 'event-1' },
        { field: 'kind', operator: '==', value: 'event-image' },
      ],
      expect.any(Function),
      expect.any(Function),
    )
  })
})
