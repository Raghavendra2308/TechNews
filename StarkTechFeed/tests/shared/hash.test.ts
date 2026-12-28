import { describe, expect, it } from 'vitest'
import { createArticleIdentityHash } from '../../src/features/news/utils/identity'
import { sha256Hex } from '../../src/shared/utils/hash'
import { normalizeArticleUrl } from '../../src/shared/utils/url'

describe('sha256 utility', () => {
  it('matches the empty-string test vector', () => {
    expect(sha256Hex('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    )
  })

  it('produces stable output for repeated input', () => {
    expect(sha256Hex('abc')).toBe(sha256Hex('abc'))
    expect(sha256Hex('abc')).not.toBe(sha256Hex('abd'))
  })
})

describe('article identity', () => {
  it('normalizes tracking parameters and www prefixes', () => {
    expect(
      normalizeArticleUrl(
        'HTTP://WWW.Example.com/posts/1/?utm_source=x&id=2#frag',
      ),
    ).toBe('https://example.com/posts/1?id=2')
  })

  it('rejects non-http(s) urls', () => {
    expect(normalizeArticleUrl('javascript:alert(1)')).toBeNull()
    expect(normalizeArticleUrl('not a url')).toBeNull()
  })

  it('derives identical hashes for equivalent articles', () => {
    const url = normalizeArticleUrl('https://example.com/a?utm_campaign=z')
    expect(url).not.toBeNull()
    const first = createArticleIdentityHash('New AI Chip Announced', url!)
    const second = createArticleIdentityHash(
      'new ai chip announced',
      normalizeArticleUrl('https://www.example.com/a')!,
    )
    expect(second).toBe(first)
  })
})
