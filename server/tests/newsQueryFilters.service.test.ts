import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildNewsWhere } from "../src/services/newsQueryFilters.service";
import { getNewsDateWindow } from "../src/services/newsSections.service";

describe("news query filters", () => {
  it("retains date, category, source, and search filters together", () => {
    const dateWindow = getNewsDateWindow(
      new Date("2026-12-17T10:30:00.000Z"),
    );

    assert.deepEqual(
      buildNewsWhere(
        {
          category: "Artificial Intelligence",
          source: "TechCrunch",
          search: "OpenAI GPT-5",
        },
        dateWindow,
      ),
      {
        AND: [
          {
            category: {
              notIn: ["General", "Layoffs & Workforce Changes"],
            },
          },
          {
            publishedAt: {
              gte: dateWindow.recentStart,
              lte: dateWindow.now,
            },
          },
          {
            category: {
              equals: "Artificial Intelligence",
              mode: "insensitive",
            },
          },
          {
            source: {
              is: {
                name: {
                  equals: "TechCrunch",
                  mode: "insensitive",
                },
              },
            },
          },
          {
            AND: [
              {
                OR: [
                  { title: { contains: "OpenAI", mode: "insensitive" } },
                  { description: { contains: "OpenAI", mode: "insensitive" } },
                  { category: { contains: "OpenAI", mode: "insensitive" } },
                  {
                    source: {
                      is: {
                        name: {
                          contains: "OpenAI",
                          mode: "insensitive",
                        },
                      },
                    },
                  },
                ],
              },
              {
                OR: [
                  { title: { contains: "GPT-5", mode: "insensitive" } },
                  { description: { contains: "GPT-5", mode: "insensitive" } },
                  { category: { contains: "GPT-5", mode: "insensitive" } },
                  {
                    source: {
                      is: {
                        name: {
                          contains: "GPT-5",
                          mode: "insensitive",
                        },
                      },
                    },
                  },
                ],
              },
            ],
          },
        ],
      },
    );
  });
});
