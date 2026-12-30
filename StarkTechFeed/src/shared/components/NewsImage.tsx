import { useEffect, useState } from 'react'
import {
  categoryFallbackImages,
  GLOBAL_FALLBACK_IMAGE,
} from '../constants/imageConfig'

export interface NewsImageArticle {
  id: string | number
  title: string
  category: string | null
  image: string | null
}

const stableHash = (value: string): number => {
  let hash = 0
  for (const character of value) {
    hash = (hash * 31 + character.charCodeAt(0)) | 0
  }
  return Math.abs(hash)
}

const isHttpImageUrl = (value: string | undefined): value is string => {
  if (!value) return false
  return /^https?:\/\//i.test(value.trim())
}

const getCategoryFallback = (
  article: Pick<NewsImageArticle, 'id' | 'title' | 'category'>,
): string => {
  const images = categoryFallbackImages[article.category ?? '']
  if (!images?.length) return GLOBAL_FALLBACK_IMAGE
  return images[stableHash(`${article.id}:${article.title}`) % images.length]
}

export function NewsImage({
  article,
  eager = false,
  className = '',
}: {
  article: NewsImageArticle
  eager?: boolean
  className?: string
}) {
  const originalUrl = isHttpImageUrl(article.image ?? undefined)
    ? article.image!.trim()
    : null
  const [currentUrl, setCurrentUrl] = useState<string>(
    () => originalUrl ?? getCategoryFallback(article),
  )

  useEffect(() => {
    setCurrentUrl(originalUrl ?? getCategoryFallback(article))
  }, [article.id, article.title, article.category, originalUrl])

  if (!currentUrl) {
    return (
      <div
        aria-hidden="true"
        className={`bg-[radial-gradient(circle_at_30%_20%,#16202b,#0b0f16)] ${className}`}
      />
    )
  }

  return (
    <img
      key={`${article.id}-${currentUrl}`}
      src={currentUrl}
      alt=""
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="strict-origin-when-cross-origin"
      onError={() => {
        setCurrentUrl((url) =>
          url === GLOBAL_FALLBACK_IMAGE ? '' : GLOBAL_FALLBACK_IMAGE,
        )
      }}
      className={className}
    />
  )
}
