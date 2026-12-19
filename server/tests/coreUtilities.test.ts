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
