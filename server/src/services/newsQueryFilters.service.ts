import type { Prisma } from "../../generated/prisma/client";
import type { NewsQuery } from "../validators/news.validator";
import type { NewsDateWindow } from "./newsSections.service";

export const buildNewsWhere = (
  query: Pick<NewsQuery, "category" | "source" | "search" | "dateFrom" | "dateTo">,
  dateWindow: NewsDateWindow,
): Prisma.NewsWhereInput => {
  const filters: Prisma.NewsWhereInput[] = [
    { category: { notIn: ["General", "Layoffs & Workforce Changes"] } },
    {
      publishedAt: {
        gte: dateWindow.recentStart,
        lte: dateWindow.now,
      },
    },
  ];

  if (query.category !== undefined) {
    filters.push({
      category: {
        equals: query.category,
        mode: "insensitive",
      },
    });
  }

  if (query.source !== undefined) {
    filters.push({
      source: {
        is: {
          name: {
            equals: query.source,
            mode: "insensitive",
          },
        },
      },
    });
  }

  if (query.dateFrom !== undefined || query.dateTo !== undefined) {
    filters.push({
      publishedAt: {
        ...(query.dateFrom !== undefined
          ? { gte: new Date(query.dateFrom) }
          : {}),
        ...(query.dateTo !== undefined
          ? { lte: new Date(query.dateTo) }
          : {}),
      },
    });
  }

  if (query.search !== undefined) {
    const searchTerms = query.search.split(/\s+/);
    filters.push({
      AND: searchTerms.map((term) => ({
        OR: [
          { title: { contains: term, mode: "insensitive" } },
          { description: { contains: term, mode: "insensitive" } },
          { category: { contains: term, mode: "insensitive" } },
          {
            source: {
              is: {
                name: {
                  contains: term,
                  mode: "insensitive",
                },
              },
            },
          },
        ],
      })),
    });
  }

  return { AND: filters };
};
