import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { newsQuerySchema } from "../src/validators/news.validator";

describe("news query validation", () => {
  it("uses default pagination and ignores blank filters", () => {
    const result = newsQuerySchema.parse({
      category: " ",
      search: "   ",
    });

    assert.equal(result.page, 1);
    assert.equal(result.limit, 10);
    assert.equal(result.featuredPage, 1);
    assert.equal(result.category, undefined);
    assert.equal(result.search, undefined);
  });

  it("parses pagination and trims text filters", () => {
    const result = newsQuerySchema.parse({
      page: "2",
      limit: "25",
      featuredPage: "3",
      category: "  AI  ",
      source: " BBC ",
      search: " OpenAI  launches ",
    });

    assert.deepEqual(result, {
      page: 2,
      limit: 25,
      featuredPage: 3,
      category: "AI",
      source: "BBC",
      search: "OpenAI  launches",
    });
  });

  it("rejects malformed or out-of-range pagination", () => {
    for (const query of [
      { page: "0" },
      { page: "1.5" },
      { page: ["1", "2"] },
      { limit: "101" },
      { page: "9007199254740991", limit: "100" },
      { featuredPage: "0" },
      { featuredPage: "9007199254740991" },
    ]) {
      assert.equal(newsQuerySchema.safeParse(query).success, false);
    }
  });

  it("limits search length and term count", () => {
    assert.equal(
      newsQuerySchema.safeParse({ search: "x".repeat(201) }).success,
      false,
    );
    assert.equal(
      newsQuerySchema.safeParse({ search: "one two three four five six seven eight nine ten eleven" })
        .success,
      false,
    );
  });

  it("validates latest count and ordered date ranges", () => {
    assert.equal(newsQuerySchema.parse({ latest: "25" }).latest, 25);
    assert.equal(newsQuerySchema.safeParse({ latest: "101" }).success, false);
    assert.equal(
      newsQuerySchema.safeParse({
        dateFrom: "2026-12-19T10:00:00.000Z",
        dateTo: "2026-12-18T10:00:00.000Z",
      }).success,
      false,
    );
  });
});
