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
  const result = await prisma.news.createMany({
    data: articles.map((article) => ({
      title: article.title,
      description: article.description,
      url: article.url,
      image: article.image,
      publishedAt: article.publishedAt,
      category: article.category,
      sourceId,
    })),
    skipDuplicates: true,
  });

  return result.count;
};

export const findNewsPage = (
  where: Prisma.NewsWhereInput | undefined,
  skip: number,
  take: number,
) =>
  Promise.all([
    prisma.news.findMany({
      where,
      skip,
      take,
      orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
      include: {
        source: {
          select: { name: true },
        },
      },
    }),
    prisma.news.count({ where }),
  ]);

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
