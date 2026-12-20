import type { Prisma } from "../../generated/prisma/client";
import prisma from "../config/db";
import type { Article } from "../types/article.types";

export const findNewsSourceId = async (
  sourceName: string,
): Promise<number | null> => {
  const source = await prisma.newsSource.findUnique({
    where: { name: sourceName },
    select: { id: true },
  });

  return source?.id ?? null;
};

export const insertNewsArticles = async (
  sourceId: number,
  articles: Article[],
): Promise<number> => {
  let inserted = 0;
  for (const article of articles) {
    const result = await prisma.$executeRaw`
      INSERT INTO "public"."News"
        ("title", "description", "url", "normalizedUrl", "titleHash", "image", "publishedAt", "category", "sourceId")
      VALUES
        (${article.title}, ${article.description}, ${article.url},
         ${article.normalizedUrl}, ${article.titleHash}, ${article.image},
         ${article.publishedAt.toISOString()}::timestamptz, ${article.category}, ${sourceId})
      ON CONFLICT DO NOTHING
    `;
    inserted += Number(result);
  }
  return inserted;
};

export const findNewsArticles = (
  where: Prisma.NewsWhereInput | undefined,
) =>
  prisma.news.findMany({
    where,
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    include: {
      source: {
        select: { name: true },
      },
    },
  });

export const findNewsArticleById = (id: number) =>
  prisma.news.findFirst({
    where: {
      id,
      category: { notIn: ["General", "Layoffs & Workforce Changes"] },
    },
    include: {
      source: {
        select: { name: true, websiteUrl: true },
      },
    },
  });

export const findNewsCategories = async (): Promise<string[]> => {
  const rows = await prisma.news.findMany({
    where: {
      category: {
        notIn: ["General", "Layoffs & Workforce Changes"],
      },
    },
    distinct: ["category"],
    select: { category: true },
  });
  return rows
    .map(({ category }) => category)
    .filter((category): category is string => Boolean(category))
    .sort((left, right) => left.localeCompare(right));
};

export const findNewsSources = () =>
  prisma.newsSource.findMany({
    select: {
      id: true,
      name: true,
      websiteUrl: true,
      sourceType: true,
    },
    orderBy: { name: "asc" },
  });

export const findUncategorizedNews = () =>
  prisma.news.findMany({
    where: { category: null },
    select: {
      id: true,
      title: true,
      description: true,
    },
  });

export const findBusinessNews = () =>
  prisma.news.findMany({
    where: { category: "Tech Business & Industry" },
    select: {
      id: true,
      title: true,
      description: true,
    },
  });

export interface NewsCategoryAssignment {
  category: string;
  ids: number[];
}

export const updateNewsCategories = async (
  assignments: NewsCategoryAssignment[],
): Promise<number> => {
  if (assignments.length === 0) {
    return 0;
  }

  const updates = assignments.map(({ category, ids }) =>
    prisma.news.updateMany({
      where: {
        id: { in: ids },
        category: null,
      },
      data: { category },
    }),
  );
  const results = await prisma.$transaction(updates);

  return results.reduce((total, result) => total + result.count, 0);
};

export const reclassifyBusinessNewsAsLayoffs = async (
  ids: number[],
): Promise<number> => {
  if (ids.length === 0) {
    return 0;
  }

  const result = await prisma.news.updateMany({
    where: {
      id: { in: ids },
      category: "Tech Business & Industry",
    },
    data: { category: "Layoffs & Workforce Changes" },
  });

  return result.count;
};

export const deleteNewsPublishedBefore = async (
  cutoff: Date,
): Promise<number> => {
  const result = await prisma.news.deleteMany({
    where: {
      publishedAt: { lt: cutoff },
    },
  });

  return result.count;
};

export const findExistingTitleHashes = async (
  titleHashes: string[],
): Promise<Set<string>> => {
  if (titleHashes.length === 0) return new Set();
  const records = await prisma.$queryRaw<Array<{ titleHash: string }>>`
    SELECT "titleHash"
    FROM "public"."News"
    WHERE "titleHash" = ANY(${[...new Set(titleHashes)]}::text[])
  `;
  return new Set(records.map(({ titleHash }) => titleHash));
};

export const findExistingNormalizedUrls = async (
  normalizedUrls: string[],
): Promise<Set<string>> => {
  if (normalizedUrls.length === 0) return new Set();
  const records = await prisma.$queryRaw<Array<{ normalizedUrl: string }>>`
    SELECT "normalizedUrl"
    FROM "public"."News"
    WHERE "normalizedUrl" = ANY(${[...new Set(normalizedUrls)]}::text[])
  `;
  return new Set(records.map(({ normalizedUrl }) => normalizedUrl));
};

export const checkDatabaseHealth = async (): Promise<void> => {
  await prisma.$queryRaw`SELECT 1`;
};

