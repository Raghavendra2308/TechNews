import prisma, { disconnectDB } from "../config/db";
import { normalizeArticleUrl } from "../utils/urlNormalizer";
import { createArticleTitleHash } from "../utils/titleHash";

const backfill = async (): Promise<void> => {
  const articles = await prisma.$queryRaw<Array<{
    id: number;
    url: string;
    title: string;
  }>>`
    SELECT "id", "url", "title"
    FROM "public"."News"
    WHERE "normalizedUrl" IS NULL OR "titleHash" IS NULL
  `;

  let updated = 0;
  let normalizedUrlCollisions = 0;

  for (const article of articles) {
    const normalizedUrl = normalizeArticleUrl(article.url);
    const titleHash = createArticleTitleHash(article.title);

    try {
      await prisma.$executeRaw`
        UPDATE "public"."News"
        SET "titleHash" = ${titleHash},
            "normalizedUrl" = COALESCE("normalizedUrl", ${normalizedUrl})
        WHERE "id" = ${article.id}
      `;
      updated += 1;
    } catch (error) {
      const code =
        typeof error === "object" &&
        error !== null &&
        "code" in error
          ? String(error.code)
          : "";
      if (code === "P2002" && normalizedUrl) {
        normalizedUrlCollisions += 1;
        await prisma.$executeRaw`
          UPDATE "public"."News"
          SET "titleHash" = ${titleHash}
          WHERE "id" = ${article.id}
        `;
      }
    }
  }

  console.info(
    `Deduplication backfill complete: processed=${articles.length}, updated=${updated}, normalizedUrlCollisions=${normalizedUrlCollisions}.`,
  );
};

backfill()
  .catch((error: unknown) => {
    console.error("Deduplication backfill failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDB();
  });
