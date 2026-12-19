import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  deduplicateAndPaginateNews,
  deduplicateNewsEvents,
  deduplicateNewsEventsWithCoverage,
  rankNewsEventsByRecencyAndCoverage,
} from "../src/services/newsDeduplication.service";

const makeArticle = (
  overrides: Partial<{
    id: number;
    title: string;
    description: string | null;
    url: string;
    image: string | null;
    publishedAt: Date;
    source: { name: string };
  }> = {},
) => ({
  id: 1,
  title: "OpenAI launches GPT-5 with agentic reasoning",
  description:
    "OpenAI launched GPT-5, a new model with agentic reasoning for developers.",
  url: "https://news.example.test/openai-gpt-5",
  image: null,
  publishedAt: new Date("2026-12-16T10:00:00.000Z"),
  source: { name: "Publisher One" },
  ...overrides,
});

describe("cross-source news event deduplication", () => {
  it("groups exact stories when URL tracking parameters and host aliases differ", () => {
    const original = makeArticle({
      url: "https://www.news.example.test/story?id=42&utm_source=feed#top",
    });
    const canonicalDuplicate = makeArticle({
      id: 2,
      title: "An unrelated headline with no shared story wording",
      description: "Different description text.",
      url: "http://news.example.test/story/?id=42",
      source: { name: "Publisher Two" },
    });

    const grouped = deduplicateNewsEvents([original, canonicalDuplicate]);

    assert.equal(grouped.length, 1);
    assert.equal(grouped[0].url, original.url);
  });

  it("reports distinct-source coverage for grouped events", () => {
    const coverage = deduplicateNewsEventsWithCoverage([
      makeArticle(),
      makeArticle({
        id: 2,
        url: "https://news.example.test/openai-gpt-five",
        source: { name: "Publisher Two" },
      }),
    ]);

    assert.equal(coverage.length, 1);
    assert.equal(coverage[0].sourceCoverage, 2);
  });

  it("shows one story card across five sources and counts all five sources", () => {
    const sources = [
      "Publisher One",
      "Publisher Two",
      "Publisher Three",
      "Publisher Four",
      "Publisher Five",
    ];
    const articles = sources.map((sourceName, index) =>
      makeArticle({
        id: index + 1,
        title:
          index === 0
            ? "OpenAI launches GPT-5 with agentic reasoning"
            : "OpenAI GPT-5 launch brings agentic reasoning to developers",
        description:
          "OpenAI launched GPT-5, a new model with agentic reasoning for developers.",
        url: `https://news.example.test/openai-gpt-5-source-${index + 1}`,
        source: { name: sourceName },
      }),
    );

    const coverage = deduplicateNewsEventsWithCoverage(articles);

    assert.equal(coverage.length, 1);
    assert.equal(coverage[0].sourceCoverage, 5);
  });

  it("groups duplicate RSS entries from one publisher without inflating coverage", () => {
    const coverage = deduplicateNewsEventsWithCoverage([
      makeArticle(),
      makeArticle({
        id: 2,
        url: "https://news.example.test/openai-gpt-5-second-feed",
      }),
    ]);

    assert.equal(coverage.length, 1);
    assert.equal(coverage[0].sourceCoverage, 1);
  });

  it("groups alternate headlines for one event and keeps the best representative", () => {
    const firstReport = makeArticle();
    const secondReport = makeArticle({
      id: 2,
      title: "GPT-5 release brings OpenAI's agentic model to developers",
      description:
        "OpenAI introduced GPT-5 for developers, describing its agentic reasoning capabilities and new model features.",
      url: "https://news.example.test/openai-gpt-five",
      image: "https://images.example.test/gpt5.jpg",
      publishedAt: new Date("2026-12-16T11:00:00.000Z"),
      source: { name: "Publisher Two" },
    });
    const thirdReport = makeArticle({
      id: 4,
      title: "OpenAI's GPT-5 brings agentic reasoning to developers",
      description:
        "The GPT-5 release from OpenAI brings developers an AI model with agentic reasoning capabilities.",
      url: "https://news.example.test/openai-gpt-5-agentic",
      publishedAt: new Date("2026-12-16T10:45:00.000Z"),
      source: { name: "Publisher Four" },
    });
    const unrelatedReport = makeArticle({
      id: 3,
      title: "OpenAI invests in a new Texas data center",
      description:
        "The company is funding additional infrastructure capacity in Texas.",
      url: "https://news.example.test/openai-texas-center",
      publishedAt: new Date("2026-12-16T10:30:00.000Z"),
      source: { name: "Publisher Three" },
    });

    const result = deduplicateNewsEvents([
      firstReport,
      secondReport,
      thirdReport,
      unrelatedReport,
    ]);

    assert.equal(result.length, 2);
    assert.equal(result[0].id, secondReport.id);
    assert.equal(result[0].url, secondReport.url);
    assert.equal(result[0].source.name, "Publisher Two");
    assert.equal(result[0].image, secondReport.image);
    assert.equal(result[1].id, unrelatedReport.id);
  });

  it("keeps different product launches from the same company separate", () => {
    const pixelLaunch = makeArticle({
      title: "Google unveils Pixel 10 smartphone",
      description: "Google introduced its Pixel 10 phone with a new camera.",
      url: "https://news.example.test/pixel-10",
      source: { name: "Publisher One" },
    });
    const geminiLaunch = makeArticle({
      id: 2,
      title: "Google unveils Gemini 4 for Android users",
      description: "Google introduced Gemini 4, its latest AI model for phones.",
      url: "https://news.example.test/gemini-4",
      source: { name: "Publisher Two" },
    });
    const nextPixelLaunch = makeArticle({
      id: 3,
      title: "Google unveils Pixel 11 smartphone",
      description: "Google introduced its Pixel 11 phone with a new camera.",
      url: "https://news.example.test/pixel-11",
      source: { name: "Publisher Three" },
    });

    assert.deepEqual(
      deduplicateNewsEvents([pixelLaunch, geminiLaunch, nextPixelLaunch]).map(
        ({ id }) => id,
      ).sort((left, right) => left - right),
      [1, 2, 3],
    );
  });

  it("uses descriptions to group different headlines about the same event", () => {
    const vergeReport = makeArticle({
      id: 1,
      title: "Google scraps plan to force schools to allow AI summaries to use search",
      description:
        'Google reversed its school Search policy in a settlement with the Federal Trade Commission. School administrators can choose Search without AI Overviews.',
      url: "https://news.example.test/google-school-search-policy",
      source: { name: "The Verge" },
    });
    const arsReport = makeArticle({
      id: 2,
      title: "Google will pay $1B FTC settlement, let kids opt out of AI in schools",
      description:
        "FTC gets Google to cave to parents' demands on AI search in schools.",
      url: "https://news.example.test/google-ftc-settlement",
      image: "https://images.example.test/google-school-search.jpg",
      source: { name: "Ars Technica" },
    });
    const techCrunchReport = makeArticle({
      id: 3,
      title: "Google will let schools switch off AI in Search after $1B FTC settlement",
      description:
        "Google will let school administrators choose Search without AI after the FTC settlement.",
      url: "https://news.example.test/google-schools-ai-search",
      source: { name: "TechCrunch" },
    });

    const result = deduplicateNewsEvents([
      vergeReport,
      arsReport,
      techCrunchReport,
    ]);

    assert.equal(result.length, 1);
    assert.equal(result[0].id, arsReport.id);
    assert.equal(result[0].source.name, "Ars Technica");
    assert.equal(result[0].url, arsReport.url);
  });

  it("deduplicates before pagination and keeps publisher fields intact", () => {
    const firstReport = makeArticle();
    const secondReport = makeArticle({
      id: 2,
      title: "GPT-5 release brings OpenAI's agentic model to developers",
      description:
        "OpenAI introduced GPT-5 for developers, describing its agentic reasoning capabilities and new model features.",
      url: "https://news.example.test/openai-gpt-five",
      image: "https://images.example.test/gpt5.jpg",
      publishedAt: new Date("2026-12-16T11:00:00.000Z"),
      source: { name: "Publisher Two" },
    });
    const unrelatedReport = makeArticle({
      id: 3,
      title: "OpenAI invests in a new Texas data center",
      description:
        "The company is funding additional infrastructure capacity in Texas.",
      url: "https://news.example.test/openai-texas-center",
      publishedAt: new Date("2026-12-16T10:30:00.000Z"),
      source: { name: "Publisher Three" },
    });

    const firstPage = deduplicateAndPaginateNews(
      [firstReport, secondReport, unrelatedReport],
      1,
      1,
    );
    const secondPage = deduplicateAndPaginateNews(
      [firstReport, secondReport, unrelatedReport],
      2,
      1,
    );

    assert.equal(firstPage.pagination.total, 2);
    assert.equal(firstPage.pagination.totalPages, 2);
    assert.equal(firstPage.pagination.hasNextPage, true);
    assert.equal(secondPage.pagination.hasNextPage, false);
    assert.equal(firstPage.articles[0].id, 2);
    assert.equal(secondPage.articles[0].id, 3);
    assert.notEqual(firstPage.articles[0].url, secondPage.articles[0].url);
    assert.equal(firstPage.articles[0].source.name, "Publisher Two");
  });
});

describe("recency and source-coverage ranking", () => {
  it("ranks recent multi-source coverage above single-source news and demotes stale items", () => {
    const now = new Date("2026-12-17T12:00:00.000Z");
    const freshSingleSource = makeArticle({
      id: 10,
      title: "Apple announces a new MacBook design",
      publishedAt: new Date("2026-12-17T11:00:00.000Z"),
      source: { name: "Publisher A" },
    });
    const recentMultiSource = makeArticle({
      id: 20,
      title: "Google launches a new Pixel smartphone",
      publishedAt: new Date("2026-12-17T06:00:00.000Z"),
      source: { name: "Publisher B" },
    });
    const staleMultiSource = makeArticle({
      id: 30,
      title: "Microsoft announces a new Surface laptop",
      publishedAt: new Date("2026-12-14T12:00:00.000Z"),
      source: { name: "Publisher C" },
    });

    const ranked = rankNewsEventsByRecencyAndCoverage(
      [
        { article: freshSingleSource, sourceCoverage: 1 },
        { article: recentMultiSource, sourceCoverage: 4 },
        { article: staleMultiSource, sourceCoverage: 4 },
      ],
      now,
    );

    assert.deepEqual(
      ranked.map(({ article }) => article.id),
      [recentMultiSource.id, freshSingleSource.id, staleMultiSource.id],
    );
  });

  it("prefers events with three-source coverage over two-source events at equal recency", () => {
    const publishedAt = new Date("2026-12-17T11:00:00.000Z");
    const twoSources = makeArticle({
      id: 40,
      title: "Google announces a new Pixel phone",
      publishedAt,
      source: { name: "Publisher A" },
    });
    const threeSources = makeArticle({
      id: 41,
      title: "Apple announces a new MacBook design",
      publishedAt,
      source: { name: "Publisher B" },
    });

    const ranked = rankNewsEventsByRecencyAndCoverage(
      [
        { article: twoSources, sourceCoverage: 2 },
        { article: threeSources, sourceCoverage: 3 },
      ],
      publishedAt,
    );

    assert.deepEqual(
      ranked.map(({ article }) => article.id),
      [threeSources.id, twoSources.id],
    );
  });

  it("ranks grouped events using their newest report, not an older representative", () => {
    const now = new Date("2026-12-17T12:00:00.000Z");
    const olderRepresentative = makeArticle({
      id: 50,
      title: "Google announces a new Pixel phone",
      publishedAt: new Date("2026-12-15T12:00:00.000Z"),
      source: { name: "Publisher A" },
    });
    const newerEvent = makeArticle({
      id: 51,
      title: "Apple announces a new MacBook design",
      publishedAt: new Date("2026-12-17T10:30:00.000Z"),
      source: { name: "Publisher B" },
    });

    const ranked = rankNewsEventsByRecencyAndCoverage(
      [
        {
          article: olderRepresentative,
          sourceCoverage: 3,
          latestPublishedAt: new Date("2026-12-17T11:00:00.000Z"),
        },
        { article: newerEvent, sourceCoverage: 3 },
      ],
      now,
    );

    assert.deepEqual(
      ranked.map(({ article }) => article.id),
      [olderRepresentative.id, newerEvent.id],
    );
  });
});
