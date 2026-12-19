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
