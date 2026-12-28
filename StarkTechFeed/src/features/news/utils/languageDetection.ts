const COMMON_SPANISH_WORDS = new Set([
  'el', 'la', 'los', 'las', 'de', 'del', 'que', 'y', 'en', 'una', 'empresa',
  'presenta', 'nueva', 'plataforma', 'para', 'por', 'con',
])

export const detectEnglishLanguage = (
  title: string,
  description: string | null,
): boolean => {
  const text = `${title} ${description ?? ''}`
  const words =
    text
      .toLowerCase()
      .match(/[a-z]+/g)
      ?.filter((word) => word.length >= 2) ?? []

  if (words.length === 0) return false

  const asciiRatio =
    [...text].filter((character) => character.charCodeAt(0) <= 127).length /
    Math.max(1, [...text].length)
  const spanishWordCount = words.filter((word) =>
    COMMON_SPANISH_WORDS.has(word),
  ).length

  if (asciiRatio < 0.75) return false
  if (spanishWordCount >= 4) return false

  return true
}
