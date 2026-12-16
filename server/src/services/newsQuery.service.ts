import type { Prisma } from "../../generated/prisma/client";
import { findNewsPage } from "../models/news.model";
import type { NewsQuery } from "../validators/news.validator";

export const getNewsPage = async ({
  page,
  limit,
  category,
  source,
  search,
}: NewsQuery) => {
  const filters: Prisma.NewsWhereInput[] = [{ category: { not: "General" } }];

  if (category !== undefined) {
    filters.push({
      category: {
        equals: category,
        mode: "insensitive",
      },
    });
  }

  if (source !== undefined) {
    filters.push({
      source: {
        is: {
          name: {
            equals: source,
            mode: "insensitive",
          },
        },
      },
    });
  }

  if (search !== undefined) {
    const searchTerms = search.split(/\s+/);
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

  const [articles, total] = await findNewsPage(
    filters.length > 0 ? { AND: filters } : undefined,
    (page - 1) * limit,
    limit,
  );
  const totalPages = Math.ceil(total / limit);

  return {
    articles,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
    },
  };
};
