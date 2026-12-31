import { describe, expect, it } from 'vitest'
import { knownFallbackImages } from '../../src/shared/constants/imageConfig'
import { selectNewsImage } from '../../src/features/news/utils/imageSelection'

describe('news image fallback selection', () => {
  it('uses a stable fallback from the article category', () => {
    const first = selectNewsImage(null, 'Software & Platforms', 'article-1')

    expect(first).toMatch(/^\/images\/categories\/software-\d+\.webp$/)
    expect(
      selectNewsImage(null, 'Software & Platforms', 'article-1'),
    ).toBe(first)
  })

  it('uses a varied local fallback when the category is unknown', () => {
    const fallback = selectNewsImage(null, 'Unknown category', 'article-2')

    expect(knownFallbackImages.has(fallback)).toBe(true)
  })

  it('preserves a valid source image URL', () => {
    const sourceImage = 'https://news.example/image.webp'

    expect(
      selectNewsImage(sourceImage, 'Software & Platforms', 'article-3'),
    ).toBe(sourceImage)
  })
})
