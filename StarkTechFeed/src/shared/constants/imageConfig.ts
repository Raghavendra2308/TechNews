export const GLOBAL_FALLBACK_IMAGE = '/images/categories/ai-1.webp'

const categoryImages = (prefix: string, extension = 'webp') =>
  Array.from({ length: 10 }, (_, index) =>
    `/images/categories/${prefix}-${index + 1}.${extension}`,
  )

export const categoryFallbackImages: Record<string, string[]> = {
  'Artificial Intelligence': categoryImages('ai'),
  'Software & Platforms': categoryImages('software'),
  'Cloud & Data Centers': categoryImages('cloud'),
  'Gadgets & Consumer Electronics': categoryImages('gadgets'),
  'Gadgets & Cybersecurity': categoryImages('cybersecurity'),
  'Tech Business & Industry': categoryImages('startups'),
  'Semiconductors & Chips': categoryImages('hardware'),
  'Robotics & Automation': categoryImages('robotics'),
  'Space Technology': categoryImages('space').map((image, index) =>
    index >= 5 ? image.replace('.webp', '.jpg') : image,
  ),
  'Electric Vehicles & Automotive Tech': categoryImages('ev'),
  'Telecommunications & Networks': categoryImages('telecom'),
  'Fintech & Digital Payments': categoryImages('fintech'),
  'Biotechnology & Health Tech': categoryImages('health'),
  Blockchain: categoryImages('blockchain'),
  'Mobile App Development': categoryImages('mobile'),
  'Internet of Things': categoryImages('iot'),
  'Data Engineering & Analytics': categoryImages('data'),
  'Emerging Technology & Research': categoryImages('emerging'),
  'Technology Policy & Regulations': categoryImages('policy'),
}

export const allCategoryFallbackImages = Object.values(categoryFallbackImages)
  .flat()

export const knownFallbackImages = new Set(allCategoryFallbackImages)

export const getCategoryFallbackImage = (
  category: string | null,
  stableKey: string,
): string => {
  const images =
    (category && categoryFallbackImages[category]) ?? allCategoryFallbackImages
  if (images.length === 0) return GLOBAL_FALLBACK_IMAGE

  let hash = 0
  for (const character of stableKey) {
    hash = ((hash << 5) - hash + character.charCodeAt(0)) | 0
  }
  return images[Math.abs(hash) % images.length] ?? GLOBAL_FALLBACK_IMAGE
}
