import { createHash } from "node:crypto";

export const normalizeArticleTitle = (title: string): string =>
  title
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\b(a|an|the|and|or|for|to|of|in|on|with|at)\b/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

export const createArticleTitleHash = (title: string): string =>
  createHash("sha256")
    .update(normalizeArticleTitle(title))
    .digest("hex");

export const createArticleIdentityHash = (
  title: string,
  normalizedUrl: string,
): string =>
  createHash("sha256")
    .update(
      `article-v2\u0000${normalizeArticleTitle(title)}\u0000${normalizedUrl}`,
    )
    .digest("hex");
