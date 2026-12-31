import type { StoredAssetKind } from '../database/schema'

export const MAX_COMPRESSED_IMAGE_BYTES = 300 * 1024
export const MAX_IMAGE_DATA_URL_LENGTH = 420_000

const IMAGE_MIME_TYPE = 'image/webp'
const COMPRESSION_QUALITIES = [0.86, 0.78, 0.7, 0.62, 0.54]
const MAX_COMPRESSION_PASSES = 7

const dimensionsFor = (
  kind: StoredAssetKind,
): { width: number; height: number } =>
  kind === 'event-image'
    ? { width: 1920, height: 1080 }
    : { width: 512, height: 512 }

const canvasBlob = (
  canvas: HTMLCanvasElement,
  quality: number,
): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('The selected image could not be compressed.'))
          return
        }
        if (blob.type !== IMAGE_MIME_TYPE) {
          reject(new Error('This browser cannot encode images as WebP.'))
          return
        }
        resolve(blob)
      },
      IMAGE_MIME_TYPE,
      quality,
    )
  })

const blobToDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () =>
      reject(new Error('The compressed image could not be read.'))
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('The compressed image could not be encoded.'))
        return
      }
      resolve(reader.result)
    }
    reader.readAsDataURL(blob)
  })

export const validateCompressedImage = (
  imageData: string,
  mimeType: string,
  sizeBytes: number,
): string | null => {
  if (mimeType !== IMAGE_MIME_TYPE) {
    return 'Images must be compressed to WebP before being shared.'
  }
  if (
    !Number.isInteger(sizeBytes) ||
    sizeBytes <= 0 ||
    sizeBytes > MAX_COMPRESSED_IMAGE_BYTES
  ) {
    return 'The compressed image must be 300 KB or smaller.'
  }
  if (
    imageData.length > MAX_IMAGE_DATA_URL_LENGTH ||
    !new RegExp(
      `^data:${IMAGE_MIME_TYPE};base64,[A-Za-z0-9+/]+={0,2}$`,
    ).test(imageData)
  ) {
    return 'The encoded image exceeds the Firestore image size limit.'
  }
  return null
}

export const compressImageFile = async (
  file: File,
  kind: StoredAssetKind,
): Promise<{ imageData: string; mimeType: string; sizeBytes: number }> => {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('The selected image could not be decoded.')
  }

  try {
    if (
      !Number.isFinite(bitmap.width) ||
      !Number.isFinite(bitmap.height) ||
      bitmap.width <= 0 ||
      bitmap.height <= 0
    ) {
      throw new Error('The selected image has invalid dimensions.')
    }

    const maximum = dimensionsFor(kind)
    const initialScale = Math.min(
      maximum.width / bitmap.width,
      maximum.height / bitmap.height,
      1,
    )
    let width = Math.max(1, Math.round(bitmap.width * initialScale))
    let height = Math.max(1, Math.round(bitmap.height * initialScale))

    for (let pass = 0; pass < MAX_COMPRESSION_PASSES; pass += 1) {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')
      if (!context) {
        throw new Error('This browser cannot prepare the selected image.')
      }
      context.drawImage(bitmap, 0, 0, width, height)

      for (const quality of COMPRESSION_QUALITIES) {
        const blob = await canvasBlob(canvas, quality)
        if (blob.size > MAX_COMPRESSED_IMAGE_BYTES) continue
        const imageData = await blobToDataUrl(blob)
        const validationError = validateCompressedImage(
          imageData,
          blob.type,
          blob.size,
        )
        if (validationError) throw new Error(validationError)
        return {
          imageData,
          mimeType: blob.type,
          sizeBytes: blob.size,
        }
      }

      width = Math.max(1, Math.floor(width * 0.75))
      height = Math.max(1, Math.floor(height * 0.75))
    }
  } finally {
    bitmap.close()
  }

  throw new Error(
    'This image could not be compressed below 300 KB. Choose a smaller image.',
  )
}
