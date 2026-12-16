import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  categorizeNews,
  isTechRelatedCategory,
} from "../src/services/newsCategory.service";

describe("news categorization", () => {
  it("places layoff and job-reduction stories in their own category", () => {
    for (const title of [
      "Acme announces layoffs across its global workforce",
      "Cloud company cuts 1,200 jobs",
      "Technology workers laid off after office closure",
      "Hiring freezes and workforce reductions announced",
    ]) {
      assert.equal(
        categorizeNews(title, null),
        "Layoffs & Workforce Changes",
      );
    }
  });

  it("keeps hiring and unrelated business stories out of the layoffs category", () => {
    assert.equal(
      categorizeNews("Technology company announces hiring for 200 roles", null),
      "Tech Business & Industry",
    );
    assert.equal(
      categorizeNews("AI startup raises a new funding round", null),
      "Artificial Intelligence",
    );
  });

  it("filters out stories that do not match a technology category", () => {
    const category = categorizeNews(
      "Local council approves funding for a new public park",
      "The project will add walking paths and community facilities.",
    );

    assert.equal(category, "General");
    assert.equal(isTechRelatedCategory(category), false);
    assert.equal(isTechRelatedCategory("Software & Platforms"), true);
  });
});
