const COMMON_ENGLISH_WORDS = new Set([
  "the", "be", "to", "of", "and", "a", "in", "that", "have", "it",
  "for", "not", "with", "as", "you", "at", "this", "from", "or",
  "by", "an", "but", "can", "will", "new", "news", "technology",
  "software", "company", "after", "said", "its", "has", "been",
]);
const COMMON_SPANISH_WORDS = new Set([
  "el", "la", "los", "las", "de", "del", "que", "y", "en", "una",
  "empresa", "presenta", "nueva", "plataforma", "para", "por", "con",
]);
export const detectEnglishLanguage = (
  title: string,
  description: string | null,
): { isEnglish: boolean; reason: string } => {
  const text = `${title} ${description ?? ""}`;
  const words = text
    .toLowerCase()
    .match(/[a-z]+/g)
    ?.filter((word) => word.length >= 2) ?? [];

  if (words.length === 0) {
    return { isEnglish: false, reason: "No English or Latin words detected" };
  }

  const asciiRatio =
    [...text].filter((character) => character.charCodeAt(0) <= 127).length /
    Math.max(1, [...text].length);
  const spanishWordCount = words.filter((word) =>
    COMMON_SPANISH_WORDS.has(word),
  ).length;

  if (asciiRatio < 0.75) {
    return { isEnglish: false, reason: "Low ASCII text ratio" };
  }
  if (spanishWordCount >= 4) {
    return { isEnglish: false, reason: "Common Spanish words detected" };
  }

  return { isEnglish: true, reason: "Heuristic English text match" };
};
