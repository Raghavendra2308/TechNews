const namedEntities: Record<string, string> = {
  amp: '&',
  apos: "'",
  copy: '©',
  gt: '>',
  hellip: '…',
  ldquo: '“',
  lpar: '(',
  lsquo: '‘',
  lt: '<',
  mdash: '—',
  nbsp: ' ',
  ndash: '–',
  quot: '"',
  reg: '®',
  rpar: ')',
  rsquo: '’',
  sol: '/',
  trade: '™',
}

const decodeWithoutDom = (value: string): string =>
  value.replace(/&(#x[\da-f]+|#\d+|[a-z][\da-z]+);/gi, (entity, reference: string) => {
    if (reference.startsWith('#')) {
      const codePoint = reference[1]?.toLowerCase() === 'x'
        ? Number.parseInt(reference.slice(2), 16)
        : Number.parseInt(reference.slice(1), 10)
      return Number.isInteger(codePoint) && codePoint > 0 && codePoint <= 0x10ffff
        ? String.fromCodePoint(codePoint)
        : '\uFFFD'
    }
    return namedEntities[reference.toLowerCase()] ?? entity
  })

export const decodeHtmlEntities = (value: string): string => {
  if (typeof document === 'undefined') return decodeWithoutDom(value)
  const decoder = document.createElement('textarea')
  decoder.innerHTML = value
  return decoder.value
}

export const toPlainText = (value: string): string =>
  decodeHtmlEntities(value.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
