import { sha256Hex } from '../../../shared/utils/hash'

export const normalizeArticleTitle = (title: string): string =>
  title
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\b(a|an|the|and|or|for|to|of|in|on|with|at)\b/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()

export const createArticleIdentityHash = (
  title: string,
  normalizedUrl: string,
): string =>
  sha256Hex(
    `article-v2\u0000${normalizeArticleTitle(title)}\u0000${normalizedUrl}`,
  )
