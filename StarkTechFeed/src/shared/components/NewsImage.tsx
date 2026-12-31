import { useEffect, useState } from 'react'
import { getCategoryFallbackImage } from '../constants/imageConfig'

export interface NewsImageArticle {
  id: string | number
  title: string
  category: string | null
  image: string | null
}

const isHttpImageUrl = (value: string | undefined): value is string => {
  if (!value) return false
  return /^https?:\/\//i.test(value.trim())
}

const getCategoryFallback = (
  article: Pick<NewsImageArticle, 'id' | 'title' | 'category'>,
): string =>
  getCategoryFallbackImage(
    article.category,
    `${article.id}:${article.title}`,
  )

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
  const fallbackUrl = getCategoryFallback(article)
  const [currentUrl, setCurrentUrl] = useState<string>(
    () => originalUrl ?? fallbackUrl,
  )

  useEffect(() => {
    setCurrentUrl(originalUrl ?? fallbackUrl)
  }, [originalUrl, fallbackUrl])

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
          url === fallbackUrl ? '' : fallbackUrl,
        )
      }}
      className={className}
    />
  )
}
