import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  backfillDeduplicationArticles,
  type DeduplicationBackfillArticle,
} from "../src/scripts/backfillDeduplication";
import { normalizeArticleUrl } from "../src/utils/urlNormalizer";
import {
  createArticleIdentityHash,
  createArticleTitleHash,
} from "../src/utils/titleHash";
import { isLayoffNews } from "../src/services/newsCategory.service";
import { detectEnglishLanguage } from "../src/services/languageDetection.service";
import {
  isValidOriginalImage,
  selectCategoryFallbackImage,
  selectRssImage,
  selectNewsImage,
} from "../src/services/imageSelection.service";
import { categoryFallbackImages } from "../src/config/imageConfig";
import {
  getFallbackImage,
  GLOBAL_FALLBACK_IMAGE,
} from "../../client1/src/dashboard/components/newsImageFallback";
import { getNewsRetentionCutoff } from "../src/services/newsCleanUp.service";
import {
  filterArticlesWithUsableTitles,
  isUsableArticleTitle,
  titlesMatchSufficiently,
} from "../src/services/articleContentValidation.service";
import { getValidatedExternalDescription } from "../src/services/configuredApi.service";

describe("core ingestion utilities", () => {
  it("uses a three-day retention cutoff", () => {
    const now = new Date("2026-12-19T12:00:00.000Z");
    assert.equal(
      getNewsRetentionCutoff(now).toISOString(),
      "2026-12-16T12:00:00.000Z",
    );
  });

  it("normalizes HTTP/HTTPS, tracking parameters, fragments, and host casing", () => {
    const httpUrl =
      "http://WWW.Example.com/Story/?utm_source=feed&b=2&a=1#top";
    const httpsUrl =
      "https://example.com/Story?a=1&b=2";

    assert.equal(normalizeArticleUrl(httpUrl), normalizeArticleUrl(httpsUrl));
  });

  it("creates stable normalized title hashes", () => {
    assert.equal(
      createArticleTitleHash("The New AI Platform!"),
      createArticleTitleHash("new ai platform"),
    );
  });

  it("keeps identical titles distinct when article URLs and sources differ", () => {
    const title = "The New AI Platform!";
    const firstArticle = {
      source: "Publisher One",
      url: normalizeArticleUrl("https://publisher-one.example/story"),
    };
    const secondArticle = {
      source: "Publisher Two",
      url: normalizeArticleUrl("https://publisher-two.example/story"),
    };
    assert.ok(firstArticle.url);
    assert.ok(secondArticle.url);
    assert.notEqual(firstArticle.source, secondArticle.source);
    assert.notEqual(firstArticle.url, secondArticle.url);

    assert.notEqual(
      createArticleIdentityHash(title, firstArticle.url),
      createArticleIdentityHash(title, secondArticle.url),
    );
    assert.notEqual(
      createArticleIdentityHash(title, firstArticle.url),
      createArticleTitleHash(title),
    );
    const sameArticleAlias = normalizeArticleUrl(
      "http://www.publisher-one.example/story/?utm_source=feed",
    );
    assert.equal(sameArticleAlias, firstArticle.url);
    assert.ok(sameArticleAlias);
    assert.equal(
      createArticleIdentityHash(title, sameArticleAlias),
      createArticleIdentityHash(title, firstArticle.url),
    );
  });

  it("upgrades populated title hashes and safely handles PostgreSQL URL collisions", async () => {
    const title = "The New AI Platform!";
    const normalizedUrl = normalizeArticleUrl(
      "https://publisher.example/story",
    );
    const collisionAlias =
      "http://www.publisher.example/story/?utm_source=feed";
    assert.ok(normalizedUrl);
    assert.equal(normalizeArticleUrl(collisionAlias), normalizedUrl);

    const articles: DeduplicationBackfillArticle[] = [
      {
        id: 1,
        url: normalizedUrl,
        title,
        normalizedUrl,
        titleHash: createArticleTitleHash(title),
      },
      {
        id: 2,
        url: collisionAlias,
        title,
        normalizedUrl: null,
        titleHash: createArticleTitleHash(title),
      },
    ];
    const updatedWithUrl: Array<{
      id: number;
      titleHash: string;
      normalizedUrl: string | null;
    }> = [];
    const updatedHashOnly: Array<{ id: number; titleHash: string }> = [];
    const postgresUniqueViolation = Object.assign(
      new Error(
        'Raw query failed. Code: "23505". Message: duplicate key value violates unique constraint "News_normalizedUrl_key"',
      ),
      {
        code: "P2010",
        meta: {
          code: "23505",
          message:
            'duplicate key value violates unique constraint "News_normalizedUrl_key"',
        },
      },
    );

    const result = await backfillDeduplicationArticles(
      articles,
      async (id, titleHash, url) => {
        updatedWithUrl.push({ id, titleHash, normalizedUrl: url });
        if (id === 2) throw postgresUniqueViolation;
        return 1;
      },
      async (id, titleHash) => {
        updatedHashOnly.push({ id, titleHash });
        return 1;
      },
    );

    assert.deepEqual(result, {
      processed: 2,
      updated: 2,
      normalizedUrlCollisions: 1,
      titleHashCollisions: 0,
    });
    assert.equal(
      updatedWithUrl[0].titleHash,
      createArticleIdentityHash(title, normalizedUrl),
    );
    assert.equal(updatedWithUrl[1].normalizedUrl, normalizedUrl);
    assert.deepEqual(updatedHashOnly, [
      {
        id: 2,
        titleHash: createArticleIdentityHash(
          title,
          `${collisionAlias}\u00002`,
        ),
      },
    ]);
  });

  it("does not count zero-row updates or swallow unrelated PostgreSQL violations", async () => {
    const title = "The New AI Platform!";
    const url = "https://publisher.example/story";
    const normalizedUrl = normalizeArticleUrl(url);
    assert.ok(normalizedUrl);
    const article: DeduplicationBackfillArticle = {
      id: 3,
      url,
      title,
      normalizedUrl: null,
      titleHash: createArticleTitleHash(title),
    };

    const noUpdate = await backfillDeduplicationArticles(
      [article],
      async () => 0,
      async () => 0,
    );
    assert.equal(noUpdate.updated, 0);

    const unrelatedUniqueViolation = Object.assign(
      new Error("duplicate key value violates unique constraint News_url_key"),
      {
        code: "P2010",
        meta: {
          code: "23505",
          message:
            'duplicate key value violates unique constraint "News_url_key"',
        },
      },
    );
    await assert.rejects(
      backfillDeduplicationArticles(
        [article],
        async () => {
          throw unrelatedUniqueViolation;
        },
        async () => 0,
      ),
      (error) => error === unrelatedUniqueViolation,
    );
  });

  it("handles a PostgreSQL titleHash violation if that unique index reports first", async () => {
    const article: DeduplicationBackfillArticle = {
      id: 4,
      url: "http://www.publisher.example/story/?utm_source=feed",
      title: "The New AI Platform!",
      normalizedUrl: null,
      titleHash: createArticleTitleHash("The New AI Platform!"),
    };
    const postgresUniqueViolation = Object.assign(
      new Error(
        'Raw query failed. Code: "23505". Message: duplicate key value violates unique constraint "News_titleHash_key"',
      ),
      {
        code: "P2010",
        meta: {
          code: "23505",
          message:
            'duplicate key value violates unique constraint "News_titleHash_key"',
        },
      },
    );
    const hashOnlyUpdates: Array<{ id: number; titleHash: string }> = [];

    const result = await backfillDeduplicationArticles(
      [article],
      async () => {
        throw postgresUniqueViolation;
      },
      async (id, titleHash) => {
        hashOnlyUpdates.push({ id, titleHash });
        return 1;
      },
    );

    assert.deepEqual(result, {
      processed: 1,
      updated: 1,
      normalizedUrlCollisions: 0,
      titleHashCollisions: 1,
    });
    assert.deepEqual(hashOnlyUpdates, [
      {
        id: article.id,
        titleHash: createArticleIdentityHash(
          article.title,
          `${article.url}\u0000${article.id}`,
        ),
      },
    ]);
  });

  it("rejects blank, placeholder, and generic article titles", () => {
    for (const title of [
      "",
      "   ",
      "Untitled",
      "Tech Now",
      "Tech Today",
      "Technology News",
      "Latest News",
      "Latest Tech Headlines",
    ]) {
      assert.equal(isUsableArticleTitle(title), false, title);
    }
    assert.equal(isUsableArticleTitle("OpenAI launches a new model"), true);
  });

  it("filters RSS articles by title only and retains mismatched or missing descriptions", () => {
    const articles = [
      {
        title: "Google launches Pixel 10",
        description: "The local council approved a new public park.",
      },
      { title: "Apple Vision Pro update", description: null },
      { title: "Tech Now", description: "A useful but generic title." },
      { title: "   ", description: null },
    ];

    assert.deepEqual(filterArticlesWithUsableTitles(articles), articles.slice(0, 2));
  });

  it("uses Hacker News external descriptions only when the page title matches", () => {
    assert.equal(
      getValidatedExternalDescription(
        "Google launches Pixel 10",
        '<title>Google introduces Pixel 10 smartphone</title><meta property="og:description" content="Google announced its new Pixel phone." />',
      ),
      "Google announced its new Pixel phone.",
    );
    assert.equal(
      getValidatedExternalDescription(
        "Google launches Pixel 10",
        '<title>Local council approves public park</title><meta property="og:description" content="A new park will open downtown." />',
      ),
      null,
    );
    assert.equal(
      getValidatedExternalDescription(
        "Google launches Pixel 10",
        '<title>Google announces advertising revenue decline</title><meta property="og:description" content="Google reported lower advertising revenue this quarter." />',
      ),
      null,
    );
    assert.equal(
      getValidatedExternalDescription(
        "Google launches Pixel 10",
        '<meta property="og:description" content="Google announced its new Pixel phone." />',
      ),
      null,
    );
    assert.equal(
      titlesMatchSufficiently(
        "Google launches Pixel 10",
        "Google introduces Pixel 10 smartphone",
      ),
      true,
    );
    assert.equal(
      titlesMatchSufficiently(
        "Google launches Pixel 10",
        "Google announces advertising revenue decline",
      ),
      false,
    );
  });

  it("blocks layoff news across titles and descriptions", () => {
    assert.equal(
      isLayoffNews("Company announces workforce cuts", null),
      true,
    );
    assert.equal(
      isLayoffNews("AI product launch", "The company adds a new model."),
      false,
    );
  });

  it("rejects clearly non-English text with the simple heuristic", () => {
    assert.equal(
      detectEnglishLanguage("Esta empresa presenta una nueva plataforma", null)
        .isEnglish,
      false,
    );
    assert.equal(
      detectEnglishLanguage(
        "Google announces a new artificial intelligence product",
        "The company released a new platform for developers.",
      ).isEnglish,
      true,
    );
  });

  it("uses original or stable category fallback images", () => {
    assert.equal(
      isValidOriginalImage("https://images.example.com/story.webp"),
      true,
    );
    assert.equal(isValidOriginalImage("not-a-url"), false);
    assert.equal(isValidOriginalImage("https://"), false);
    assert.equal(
      selectNewsImage(
        null,
        "Artificial Intelligence",
        "https://example.com/story",
      ),
      selectCategoryFallbackImage(
        "Artificial Intelligence",
        "https://example.com/story",
      ),
    );
    const categoryFallback = selectCategoryFallbackImage(
      "Artificial Intelligence",
      "https://example.com/story",
    );
    assert.equal(
      selectCategoryFallbackImage(
        "Artificial Intelligence",
        "https://example.com/story",
      ),
      categoryFallback,
    );
    assert.equal(
      selectNewsImage(
        "not-a-url",
        "Artificial Intelligence",
        "https://example.com/story",
      ),
      categoryFallback,
    );
    assert.equal(
      selectNewsImage(
        "ftp://images.example.com/story.webp",
        "Artificial Intelligence",
        "https://example.com/story",
      ),
      categoryFallback,
    );
  });

  it("uses image MIME types for RSS media and tolerates missing MIME metadata", () => {
    const imageUrl = "https://images.example.com/story";
    assert.equal(
      selectRssImage(
        { url: "https://media.example.com/story.mp4", type: "video/mp4" },
        { url: imageUrl, type: "image/jpeg" },
      ),
      imageUrl,
    );
    assert.equal(
      selectRssImage({
        url: "https://media.example.com/episode.mp3",
        type: "audio/mpeg",
      }),
      null,
    );
    assert.equal(
      selectNewsImage(
        selectRssImage({
          url: "https://media.example.com/episode.mp3",
          type: "audio/mpeg",
        }),
        "Gadgets & Consumer Electronics",
        "article-url",
      ),
      selectCategoryFallbackImage(
        "Gadgets & Consumer Electronics",
        "article-url",
      ),
    );
    assert.equal(
      selectRssImage({ url: "https://feed.example.com/image?id=1" }),
      "https://feed.example.com/image?id=1",
    );
    assert.equal(selectRssImage({ url: "not-a-url" }), null);
  });

  it("uses a stable category image when an article has no image", () => {
    const article = {
      id: 17,
      title: "Routine software update",
      category: "Gadgets & Cybersecurity",
    };
    const fallbackImage = getFallbackImage(article);
    assert.equal(getFallbackImage(article), fallbackImage);
    assert.ok(categoryFallbackImages[article.category].includes(fallbackImage));
    assert.equal(GLOBAL_FALLBACK_IMAGE, "/images/categories/ai-1.webp");
  });

  it("uses each category fallback once before reshuffling without an immediate repeat", () => {
    const category = "Blockchain";
    const fallbackImages = Array.from({ length: 10 }, (_, index) =>
      getFallbackImage({
        id: 700_000 + index,
        title: `Article ${index}`,
        category,
      }),
    );

    assert.equal(new Set(fallbackImages).size, 10);
    const nextImage = getFallbackImage({
      id: 700_010,
      title: "Next article",
      category,
    });
    assert.notEqual(nextImage, fallbackImages.at(-1));
  });

  it("provides ten distinct fallback choices for every supported category", () => {
    for (const [category, images] of Object.entries(categoryFallbackImages)) {
      assert.equal(images.length, 10, `${category} should have ten fallbacks`);
      assert.equal(
        new Set(images).size,
        10,
        `${category} should have ten unique fallback paths`,
      );
      const contents = images.map((image) =>
        createHash("sha256")
          .update(
            readFileSync(
              path.join(
                process.cwd(),
                "public",
                "images",
                "categories",
                path.basename(image),
              ),
            ),
          )
          .digest("hex"),
      );
      assert.equal(
        new Set(contents).size,
        10,
        `${category} should have ten unique image contents`,
      );
      for (const image of images) {
        const fileName = path.basename(image);
        assert.equal(
          existsSync(
            path.join(
              process.cwd(),
              "public",
              "images",
              "categories",
              fileName,
            ),
          ),
          true,
          `${image} should exist`,
        );
      }
    }
  });
});
