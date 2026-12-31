import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  compressImageFile,
  MAX_COMPRESSED_IMAGE_BYTES,
  MAX_IMAGE_DATA_URL_LENGTH,
  validateCompressedImage,
} from '../../src/shared/utils/compressImage'

describe('compressImageFile', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('resizes and retries quality until the WebP payload fits the cap', async () => {
    const drawImage = vi.fn()
    const qualities: number[] = []
    const canvas = {
      width: 0,
      height: 0,
      getContext: vi.fn(() => ({ drawImage })),
      toBlob: vi.fn(
        (
          callback: BlobCallback,
          mimeType?: string,
          quality?: number,
        ) => {
          const selectedQuality = quality ?? 1
          qualities.push(selectedQuality)
          const size = selectedQuality > 0.8 ? 350_000 : 250_000
          callback(
            new Blob([new Uint8Array(size)], {
              type: mimeType,
            }),
          )
        },
      ),
    }
    const bitmap = {
      width: 4000,
      height: 2000,
      close: vi.fn(),
    }

    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue(bitmap))
    vi.stubGlobal('document', {
      createElement: vi.fn(() => canvas),
    })
    vi.stubGlobal(
      'FileReader',
      class {
        result: string | ArrayBuffer | null = null
        onload: (() => void) | null = null
        onerror: (() => void) | null = null

        readAsDataURL() {
          this.result = `data:image/webp;base64,${'a'.repeat(400)}`
          queueMicrotask(() => this.onload?.())
        }
      },
    )

    const image = await compressImageFile(
      new File(['source'], 'event.png', { type: 'image/png' }),
      'event-image',
    )

    expect(canvas.width).toBe(1920)
    expect(canvas.height).toBe(960)
    expect(qualities.slice(0, 2)).toEqual([0.86, 0.78])
    expect(image.mimeType).toBe('image/webp')
    expect(image.sizeBytes).toBe(250_000)
    expect(image.sizeBytes).toBeLessThanOrEqual(MAX_COMPRESSED_IMAGE_BYTES)
    expect(bitmap.close).toHaveBeenCalledOnce()
  })

  it('rejects image data that does not meet the Firestore payload limits', () => {
    const dataUrl = `data:image/webp;base64,${'a'.repeat(128)}`

    expect(validateCompressedImage(dataUrl, 'image/webp', 1)).toBeNull()
    expect(
      validateCompressedImage(
        dataUrl,
        'image/webp',
        MAX_COMPRESSED_IMAGE_BYTES + 1,
      ),
    ).toContain('300 KB')
    expect(
      validateCompressedImage(
        `data:image/webp;base64,${'a'.repeat(MAX_IMAGE_DATA_URL_LENGTH)}`,
        'image/webp',
        1,
      ),
    ).toContain('Firestore image size limit')
    expect(
      validateCompressedImage('not-an-image', 'image/jpeg', 1),
    ).toContain('WebP')
  })

  it('rejects malformed image data URLs', () => {
    expect(
      validateCompressedImage(
        'data:image/webp;base64,not valid base64!',
        'image/webp',
        1,
      ),
    ).toContain('Firestore image size limit')
  })
})
