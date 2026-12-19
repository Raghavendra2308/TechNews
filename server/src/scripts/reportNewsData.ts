import prisma, { disconnectDB } from "../config/db";
import { isLayoffNews } from "../services/newsCategory.service";

const report = async (): Promise<void> => {
  const normalizedUrlDuplicates =
    await prisma.$queryRaw<Array<{ duplicate_groups: bigint; duplicate_rows: bigint }>>`
      SELECT
        COUNT(*)::bigint AS duplicate_groups,
        COALESCE(SUM(article_count - 1), 0)::bigint AS duplicate_rows
      FROM (
        SELECT "normalizedUrl", COUNT(*) AS article_count
        FROM "public"."News"
        WHERE "normalizedUrl" IS NOT NULL
        GROUP BY "normalizedUrl"
        HAVING COUNT(*) > 1
      ) duplicates
    `;

  const titleHashDuplicates =
    await prisma.$queryRaw<Array<{ duplicate_groups: bigint; duplicate_rows: bigint }>>`
      SELECT
        COUNT(*)::bigint AS duplicate_groups,
        COALESCE(SUM(article_count - 1), 0)::bigint AS duplicate_rows
      FROM (
        SELECT "titleHash", COUNT(*) AS article_count
        FROM "public"."News"
        WHERE "titleHash" IS NOT NULL
        GROUP BY "titleHash"
        HAVING COUNT(*) > 1
      ) duplicates
    `;

  const layoffCategoryCount =
    await prisma.$queryRaw<Array<{ count: bigint }>>`
      SELECT COUNT(*)::bigint AS count
      FROM "public"."News"
      WHERE "category" = 'Layoffs & Workforce Changes'
    `;

  const articles = await prisma.$queryRaw<Array<{
    id: number;
    title: string;
    description: string | null;
  }>>`
    SELECT "id", "title", "description"
    FROM "public"."News"
  `;
  const detectedLayoffs = articles.filter(({ title, description }) =>
    isLayoffNews(title, description),
  );

  console.log(
    JSON.stringify(
      {
        normalizedUrlDuplicates: {
          duplicateGroups: Number(normalizedUrlDuplicates[0]?.duplicate_groups ?? 0),
          duplicateRows: Number(normalizedUrlDuplicates[0]?.duplicate_rows ?? 0),
        },
        titleHashDuplicates: {
          duplicateGroups: Number(titleHashDuplicates[0]?.duplicate_groups ?? 0),
          duplicateRows: Number(titleHashDuplicates[0]?.duplicate_rows ?? 0),
        },
        layoffCategoryCount: Number(layoffCategoryCount[0]?.count ?? 0),
        detectedLayoffArticles: detectedLayoffs.length,
        sampleLayoffIds: detectedLayoffs.slice(0, 10).map(({ id }) => id),
      },
      null,
      2,
    ),
  );
};

report()
  .catch((error: unknown) => {
    console.error("News data report failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDB();
  });
