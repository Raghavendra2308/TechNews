import { Router } from "express";
import type { Prisma } from "../../generated/prisma/client";
import prisma from "../config/prisma";

const router = Router();
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

const parsePositiveInteger = (
  value: unknown,
  defaultValue: number,
): number | undefined => {
  if (value === undefined) {
    return defaultValue;
  }

  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    return undefined;
  }

  const parsedValue = Number(value);
  return Number.isSafeInteger(parsedValue) ? parsedValue : undefined;
};

const parseOptionalFilter = (value: unknown): string | undefined | null => {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    return null;
  }

  return value.trim() || undefined;
};

router.get("/", async (req, res) => {
  try {
    const page = parsePositiveInteger(req.query.page, DEFAULT_PAGE);
    const limit = parsePositiveInteger(req.query.limit, DEFAULT_LIMIT);
    const category = parseOptionalFilter(req.query.category);
    const source = parseOptionalFilter(req.query.source);
    const search = parseOptionalFilter(req.query.search);

    if (
      page === undefined ||
      limit === undefined ||
      limit > MAX_LIMIT ||
      category === null ||
      source === null ||
      search === null ||
      (search !== undefined && search.length > 200)
    ) {
      return res.status(400).json({
        success: false,
        message: `page and limit must be positive integers, limit must not exceed ${MAX_LIMIT}, and category, source, and search must be single strings (search up to 200 characters)`,
      });
    }

    const skip = (page - 1) * limit;
    if (!Number.isSafeInteger(skip)) {
      return res.status(400).json({
        success: false,
        message: "Requested page is too large",
      });
    }

    const filters: Prisma.NewsWhereInput[] = [];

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
      const searchTerms = search.split(/\s+/).filter(Boolean);

      if (searchTerms.length > 10) {
        return res.status(400).json({
          success: false,
          message: "search must contain no more than 10 terms",
        });
      }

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

    const where: Prisma.NewsWhereInput | undefined =
      filters.length > 0 ? { AND: filters } : undefined;

    const [articles, total] = await Promise.all([
      prisma.news.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
        include: {
          source: {
            select: {
              name: true,
            },
          },
        },
      }),
      prisma.news.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return res.status(200).json({
      articles,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
      },
    });
  } catch (error) {
    console.error("Error fetching news:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch news",
    });
  }
});

export default router;
