import prisma, { disconnectDB } from "../config/db";
import { normalizeArticleUrl } from "../utils/urlNormalizer";
import { createArticleIdentityHash } from "../utils/titleHash";

export interface DeduplicationBackfillArticle {
  id: number;
  url: string;
  title: string;
  normalizedUrl: string | null;
  titleHash: string | null;
}

export interface DeduplicationBackfillResult {
  processed: number;
  updated: number;
  normalizedUrlCollisions: number;
  titleHashCollisions: number;
}

type UniqueConstraint = "normalizedUrl" | "titleHash";
type UpdateWithUrl = (
  id: number,
  titleHash: string,
  normalizedUrl: string | null,
) => Promise<number>;
type UpdateHashOnly = (id: number, titleHash: string) => Promise<number>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const getBackfillUniqueConstraint = (error: unknown): UniqueConstraint | null => {
  if (!isRecord(error) || !isRecord(error.meta)) return null;

  const prismaCode = error.code;
  const meta = error.meta;
  let diagnostics: unknown[];

  if (prismaCode === "P2010" && meta.code === "23505") {
    diagnostics = [meta.constraint, meta.index, meta.message];
  } else if (prismaCode === "P2002") {
    diagnostics = [meta.target, meta.constraint, meta.index];
  } else {
    return null;
  }

  const diagnosticText = diagnostics
    .map((value) => {
      if (Array.isArray(value)) return value.join(" ");
      return typeof value === "string" ? value : "";
    })
    .join(" ");

  if (
    diagnosticText.includes("News_normalizedUrl_key") ||
    diagnosticText.includes("normalizedUrl")
  ) {
    return "normalizedUrl";
  }
  if (
    diagnosticText.includes("News_titleHash_key") ||
    diagnosticText.includes("titleHash")
  ) {
    return "titleHash";
  }
  return null;
};

export const backfillDeduplicationArticles = async (
  articles: DeduplicationBackfillArticle[],
  updateWithUrl: UpdateWithUrl,
  updateHashOnly: UpdateHashOnly,
): Promise<DeduplicationBackfillResult> => {
  let updated = 0;
  let normalizedUrlCollisions = 0;
  let titleHashCollisions = 0;

  for (const article of articles) {
    const normalizedUrl = normalizeArticleUrl(article.url);
    const identityUrl = article.normalizedUrl ?? normalizedUrl ?? article.url;
    const titleHash = createArticleIdentityHash(article.title, identityUrl);
    const needsNormalizedUrl =
      article.normalizedUrl === null && normalizedUrl !== null;

    if (article.titleHash === titleHash && !needsNormalizedUrl) continue;

    try {
      const affectedRows = await updateWithUrl(
        article.id,
        titleHash,
        normalizedUrl,
      );
      if (affectedRows > 0) updated += 1;
    } catch (error) {
      const uniqueConstraint = getBackfillUniqueConstraint(error);
      if (!normalizedUrl || !uniqueConstraint) throw error;

      if (uniqueConstraint === "normalizedUrl") {
        normalizedUrlCollisions += 1;
      } else {
        titleHashCollisions += 1;
      }

      const collisionSafeHash = createArticleIdentityHash(
        article.title,
        `${article.url}\u0000${article.id}`,
      );
      if (article.titleHash === collisionSafeHash) continue;

      const affectedRows = await updateHashOnly(
        article.id,
        collisionSafeHash,
      );
      if (affectedRows > 0) updated += 1;
    }
  }

  return {
    processed: articles.length,
    updated,
    normalizedUrlCollisions,
    titleHashCollisions,
  };
};

const backfill = async (): Promise<void> => {
  const articles = await prisma.$queryRaw<DeduplicationBackfillArticle[]>`
    SELECT "id", "url", "title", "normalizedUrl", "titleHash"
    FROM "public"."News"
  `;

  const result = await backfillDeduplicationArticles(
    articles,
    (id, titleHash, normalizedUrl) => prisma.$executeRaw`
      UPDATE "public"."News"
      SET "titleHash" = ${titleHash},
          "normalizedUrl" = COALESCE("normalizedUrl", ${normalizedUrl})
      WHERE "id" = ${id}
    `,
    (id, titleHash) => prisma.$executeRaw`
      UPDATE "public"."News"
      SET "titleHash" = ${titleHash}
      WHERE "id" = ${id}
    `,
  );

  console.info(
    `Deduplication backfill complete: processed=${result.processed}, updated=${result.updated}, normalizedUrlCollisions=${result.normalizedUrlCollisions}, titleHashCollisions=${result.titleHashCollisions}.`,
  );
};

if (require.main === module) {
  backfill()
    .catch((error: unknown) => {
      console.error("Deduplication backfill failed:", error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await disconnectDB();
    });
}
