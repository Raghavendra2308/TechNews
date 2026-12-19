import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { normalizeArticleUrl } from "../src/utils/urlNormalizer";
import { createArticleTitleHash } from "../src/utils/titleHash";
import { isLayoffNews } from "../src/services/newsCategory.service";
import { detectEnglishLanguage } from "../src/services/languageDetection.service";
import {
  isValidOriginalImage,
  selectCategoryFallbackImage,
  selectNewsImage,
} from "../src/services/imageSelection.service";
import { categoryFallbackImages } from "../src/config/imageConfig";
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
