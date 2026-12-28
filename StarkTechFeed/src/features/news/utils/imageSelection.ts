import {
  categoryFallbackImages,
  GLOBAL_FALLBACK_IMAGE,
} from '../../../shared/constants/imageConfig'

const VALID_IMAGE_PROTOCOL = /^https?:\/\//i

export const isValidOriginalImage = (value: string | null): boolean => {
  if (typeof value !== 'string' || !VALID_IMAGE_PROTOCOL.test(value.trim())) {
    return false
  }
  try {
    const url = new URL(value.trim())
    return url.hostname.length > 0
  } catch {
    return false
  }
}

export const selectNewsImage = (
  originalImage: string | null,
  category: string,
  stableKey: string,
): string => {
  const image = originalImage?.trim()
  if (image && isValidOriginalImage(image)) return image

  const images = categoryFallbackImages[category]
  if (!images?.length) return GLOBAL_FALLBACK_IMAGE

  let hash = 0
  for (const character of stableKey) {
    hash = ((hash << 5) - hash + character.charCodeAt(0)) | 0
  }
  return images[Math.abs(hash) % images.length]
}
