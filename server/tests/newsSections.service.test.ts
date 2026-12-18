import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { paginateNewsArticles } from "../src/services/newsDeduplication.service";
import {
  getNewsDateWindow,
  selectNewsSections,
} from "../src/services/newsSections.service";
import { FeaturedRotationHistory } from "../../client1/src/featuredRotation";

const makeArticle = (
  id: number,
  title: string,
  sourceName: string,
  publishedAt: Date,
) => ({
  id,
  title,
  description: `${title}. The latest report includes details about the announcement.`,
  url: `https://news.example.test/story-${id}`,
  image: null,
  publishedAt,
  source: { name: sourceName },
});

describe("Featured rotation history", () => {
  it("does not redisplay seen IDs or normalized URLs across appended batches", () => {
    const history = new FeaturedRotationHistory();
    const firstBatch = Array.from({ length: 10 }, (_, index) => ({
      id: index + 1,
      url: `https://news.example.test/story-${index + 1}`,
    }));

    for (const article of firstBatch) {
      assert.equal(history.markDisplayed(article), true);
      assert.equal(history.markDisplayed(article), false);
    }

    const nextBatch = [
      {
        id: 101,
        url: "http://www.news.example.test/story-1/?utm_source=feed#top",
      },
      firstBatch[9],
      { id: 11, url: "https://news.example.test/story-11" },
      { id: 12, url: "https://news.example.test/story-12" },
    ];

    assert.deepEqual(
      history.getUnseen(nextBatch).map(({ id }) => id),
      [11, 12],
    );
    for (const article of history.getUnseen(nextBatch)) {
      history.markDisplayed(article);
    }

    assert.deepEqual(history.getUnseen(nextBatch), []);
    assert.deepEqual(
      history.getUnseen([
        ...nextBatch,
        { id: 13, url: "https://news.example.test/story-13" },
      ]).map(({ id }) => id),
      [13],
    );
  });
});

describe("news section date windows", () => {
  it("uses Asia/Kolkata midnight and the previous three calendar days", () => {
    const now = new Date("2026-12-17T10:30:00.000Z");
    const window = getNewsDateWindow(now);

    assert.equal(window.todayStart.toISOString(), "2026-12-16T18:30:00.000Z");
    assert.equal(window.recentStart.toISOString(), "2026-12-13T18:30:00.000Z");
    assert.equal(window.now.toISOString(), now.toISOString());
  });

  it("includes same-day multi-source stories in Trending", () => {
    const now = new Date("2026-12-17T10:30:00.000Z");
    const dateWindow = getNewsDateWindow(now);
    const todayStart = dateWindow.todayStart;
    const recentStart = dateWindow.recentStart;
    const todayEvent =
      "OpenAI launches GPT-5 with agentic reasoning for developers";
    const trendingEvent =
      "Google launches Pixel 11 with upgraded camera and battery";

    const articles = [
      makeArticle(1, todayEvent, "Publisher A", todayStart),
      makeArticle(
        2,
        todayEvent,
        "Publisher A",
        new Date(todayStart.getTime() + 60_000),
      ),
      makeArticle(
        3,
        todayEvent,
        "Publisher B",
        new Date(now.getTime() - 20 * 60_000),
      ),
      makeArticle(
        4,
        todayEvent,
        "Publisher C",
        new Date(now.getTime() - 10 * 60_000),
      ),
      makeArticle(5, "Apple confirms a new MacBook Pro launch date", "Publisher D", now),
      makeArticle(
        13,
        "Boundary article published at Kolkata midnight",
        "Publisher I",
        todayStart,
      ),
      makeArticle(
        6,
        trendingEvent,
        "Publisher A",
        new Date(todayStart.getTime() - 60 * 60_000),
      ),
      makeArticle(
        7,
        trendingEvent,
        "Publisher B",
        new Date(todayStart.getTime() - 50 * 60_000),
      ),
      makeArticle(
        8,
        trendingEvent,
        "Publisher C",
        new Date(todayStart.getTime() - 40 * 60_000),
      ),
      makeArticle(
        14,
        trendingEvent,
        "Publisher A",
        new Date(todayStart.getTime() - 30 * 60_000),
      ),
      makeArticle(
        9,
        "Samsung details new foldable phone design",
        "Publisher E",
        new Date(todayStart.getTime() - 30 * 60_000),
      ),
      makeArticle(
        10,
        "Adobe announces new creative software tools",
        "Publisher F",
        recentStart,
      ),
      makeArticle(
        11,
        "Older story outside the four-day window",
        "Publisher G",
        new Date(recentStart.getTime() - 1),
      ),
      makeArticle(
        12,
        "Future-dated story",
        "Publisher H",
        new Date(now.getTime() + 1),
      ),
    ];

    const sections = selectNewsSections(articles, dateWindow);

    assert.deepEqual(
      sections.latestArticles.map(({ id }) => id),
      [5, 4, 13],
    );
    assert.equal(sections.trending.length, 2);
    assert.ok(
      sections.trending.some(
        ({ article, sourceCoverage }) =>
          article.title === todayEvent && sourceCoverage === 3,
      ),
    );
    assert.ok(
      sections.trending.some(
        ({ article }) => article.title === trendingEvent,
      ),
    );
    assert.ok(sections.featuredArticles.length > 0);
    assert.ok(sections.featuredArticles.every(
      ({ publishedAt }) =>
        publishedAt.getTime() >= dateWindow.recentStart.getTime() &&
        publishedAt.getTime() <= dateWindow.now.getTime(),
    ));
    assert.ok(sections.featuredArticles.some(({ id }) => [1, 2, 3, 4, 5].includes(id)));
    assert.ok(sections.featuredArticles.some(({ id }) => id === 9));
    assert.ok(sections.featuredArticles.some(({ id }) => id === 10));
    assert.equal(
      sections.featuredArticles.filter(({ id }) => [1, 2, 3, 4].includes(id))
        .length,
      1,
    );

    const latestIds = new Set(sections.latestArticles.map(({ id }) => id));
    const featuredIds = new Set(sections.featuredArticles.map(({ id }) => id));
    assert.equal(featuredIds.size, sections.featuredArticles.length);
    assert.equal(latestIds.has(4), true);
    assert.equal(latestIds.has(5), true);
    assert.ok(!featuredIds.has(11));
    assert.ok(!featuredIds.has(12));
  });

  it("includes Trending events covered by at least two distinct sources", () => {
    const now = new Date("2026-12-17T10:30:00.000Z");
    const dateWindow = getNewsDateWindow(now);
    const yesterday = new Date(dateWindow.todayStart.getTime() - 60 * 60_000);
    const articles = [
      makeArticle(31, "Samsung details new foldable phone design", "Publisher A", yesterday),
      makeArticle(32, "Samsung details new foldable phone design", "Publisher B", yesterday),
      makeArticle(33, "Adobe announces new creative software tools", "Publisher C", yesterday),
      makeArticle(34, "Adobe announces new creative software tools", "Publisher D", yesterday),
      makeArticle(35, "Adobe announces new creative software tools", "Publisher E", yesterday),
      makeArticle(36, "Intel announces a new processor family", "Publisher F", yesterday),
    ];

    const sections = selectNewsSections(articles, dateWindow);

    assert.equal(sections.trending.length, 2);
    assert.deepEqual(
      sections.trending.map(({ sourceCoverage }) => sourceCoverage),
      [3, 2],
    );
    assert.ok(
      sections.trending.some(
        ({ article }) =>
          article.title === "Samsung details new foldable phone design",
      ),
    );
    assert.ok(
      !sections.trending.some(
        ({ article }) => article.title === "Intel announces a new processor family",
      ),
    );
  });

  it("moves a same-day story into Featured on the next Asia/Kolkata day", () => {
    const article = makeArticle(
      21,
      "Google announces a new cloud security feature",
      "Publisher A",
      new Date("2026-12-16T19:00:00.000Z"),
    );
    const firstDay = selectNewsSections(
      [article],
      getNewsDateWindow(new Date("2026-12-17T10:30:00.000Z")),
    );
    const nextDay = selectNewsSections(
      [article],
      getNewsDateWindow(new Date("2026-12-17T18:30:00.000Z")),
    );

    assert.deepEqual(firstDay.latestArticles.map(({ id }) => id), [21]);
    assert.deepEqual(firstDay.featuredArticles.map(({ id }) => id), [21]);
    assert.deepEqual(nextDay.latestArticles, []);
    assert.deepEqual(nextDay.featuredArticles.map(({ id }) => id), [21]);
  });

  it("includes the exact start of the four-day date range and excludes dates outside it", () => {
    const now = new Date("2026-12-17T10:30:00.000Z");
    const dateWindow = getNewsDateWindow(now);
    const boundaryArticle = makeArticle(
      20,
      "Qualcomm announces a new mobile processor",
      "Publisher A",
      dateWindow.recentStart,
    );
    const olderArticle = makeArticle(
      22,
      "Qualcomm announces an older mobile processor",
      "Publisher B",
      new Date(dateWindow.recentStart.getTime() - 1),
    );
    const futureArticle = makeArticle(
      23,
      "Qualcomm previews a future mobile processor",
      "Publisher C",
      new Date(now.getTime() + 1),
    );

    const sections = selectNewsSections(
      [boundaryArticle, olderArticle, futureArticle],
      dateWindow,
    );
    assert.deepEqual(sections.featuredArticles.map(({ id }) => id), [20]);
  });

  it("returns up to ten distinct stories for Featured rotation", () => {
    const now = new Date("2026-12-17T10:30:00.000Z");
    const dateWindow = getNewsDateWindow(now);
    const publishedAt = new Date(dateWindow.todayStart.getTime() - 60 * 60_000);
    const articles = [
      "Qualcomm announces Snapdragon partnership with Nokia",
      "Oracle opens a cloud region in Kenya for local customers",
      "Netflix tests interactive gaming features with studios",
      "AMD fixes a memory pressure issue in its graphics driver",
      "Adobe details new subscription plans for Creative Cloud",
      "Anthropic expands enterprise AI access across Europe",
      "Spotify rolls out podcast video tools for creators",
      "Zoom adds screen sharing controls to desktop meetings",
    ].map((title, index) =>
      makeArticle(index + 30, title, `Publisher ${index}`, publishedAt),
    );

    const sections = selectNewsSections(articles, dateWindow);

    assert.equal(sections.featuredArticles.length, 8);
    assert.equal(
      new Set(sections.featuredArticles.map(({ id }) => id)).size,
      8,
    );
  });

  it("paginates all selected Featured events without repeating grouped stories", () => {
    const now = new Date("2026-12-17T10:30:00.000Z");
    const dateWindow = getNewsDateWindow(now);
    const publishedAt = new Date(dateWindow.todayStart.getTime() + 30 * 60_000);
    const articles = Array.from({ length: 22 }, (_, index) =>
      makeArticle(
        index + 30,
        `OpenAI launches GPT-${index + 1} AI model for developers`,
        `Publisher ${index}`,
        publishedAt,
      ),
    );
    articles.push(
      makeArticle(
        100,
        "OpenAI's GPT-1 model launch reaches more developers",
        "Another Publisher",
        publishedAt,
      ),
    );
    articles[0].url =
      "https://www.news.example.test/story-30?utm_source=feed#top";
    articles[22].url = "http://news.example.test/story-30/";

    const { featuredArticles } = selectNewsSections(articles, dateWindow);
    const batches = [1, 2, 3].map((page) =>
      paginateNewsArticles(featuredArticles, page, 10).articles,
    );
    const displayedArticles = batches.flat();
    const displayedIds = new Set(displayedArticles.map(({ id }) => id));

    assert.deepEqual(batches.map(({ length }) => length), [10, 10, 2]);
    assert.equal(featuredArticles.length, 22);
    assert.equal(displayedArticles.length, 22);
    assert.equal(displayedIds.size, displayedArticles.length);
    assert.equal(
      displayedArticles.filter(({ id }) => [30, 100].includes(id)).length,
      1,
    );
  });

  it("ranks relevant stories by topic strength, recency, and source coverage", () => {
    const now = new Date("2026-12-17T10:30:00.000Z");
    const dateWindow = getNewsDateWindow(now);
    const articles = [
      makeArticle(
        40,
        "Qualcomm appoints a new chief executive after revenue declines",
        "Publisher A",
        new Date(dateWindow.todayStart.getTime() - 30 * 60_000),
      ),
      makeArticle(
        41,
        "Oracle opens a cloud region in Kenya for local customers",
        "Publisher B",
        new Date(dateWindow.todayStart.getTime() - 2 * 60 * 60_000),
      ),
      makeArticle(
        42,
        "Netflix tests interactive gaming features with studios",
        "Publisher C",
        new Date(dateWindow.todayStart.getTime() - 26 * 60 * 60_000),
      ),
      makeArticle(
        43,
        "AMD fixes a memory pressure issue in its graphics driver",
        "Publisher D",
        new Date(dateWindow.todayStart.getTime() - 50 * 60 * 60_000),
      ),
    ];

    const sections = selectNewsSections(articles, dateWindow);

    assert.deepEqual(
      sections.featuredArticles.map(({ id }) => id),
      [41, 42, 43, 40],
    );
  });

  it("paginates only the sorted, deduplicated Latest results", () => {
    const now = new Date("2026-12-17T10:30:00.000Z");
    const dateWindow = getNewsDateWindow(now);
    const articles = [
      makeArticle(1, "Apple announces a new MacBook Pro", "Publisher A", now),
      makeArticle(2, "Google unveils a new Pixel phone", "Publisher B", new Date(now.getTime() - 1_000)),
      makeArticle(3, "Microsoft updates Windows security features", "Publisher C", new Date(now.getTime() - 2_000)),
      makeArticle(4, "Amazon expands cloud services for developers", "Publisher D", new Date(now.getTime() - 3_000)),
    ];
    const { latestArticles } = selectNewsSections(articles, dateWindow);
    const firstPage = paginateNewsArticles(latestArticles, 1, 1);
    const secondPage = paginateNewsArticles(latestArticles, 2, 1);
    const lastPage = paginateNewsArticles(latestArticles, 4, 1);

    assert.deepEqual(firstPage.articles.map(({ id }) => id), [1]);
    assert.equal(firstPage.pagination.total, 4);
    assert.equal(firstPage.pagination.hasNextPage, true);
    assert.deepEqual(secondPage.articles.map(({ id }) => id), [2]);
    assert.deepEqual(lastPage.articles.map(({ id }) => id), [4]);
    assert.equal(lastPage.pagination.hasNextPage, false);
  });
});
