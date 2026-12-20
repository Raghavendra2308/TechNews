import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  categorizeNews,
  isTechnologyNews,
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
      categorizeNews("Google is hiring firmware engineers", null),
      "Tech Business & Industry",
    );
    assert.equal(
      isTechnologyNews("Google is hiring firmware engineers", null),
      true,
    );
    assert.equal(
      categorizeNews("City hospital is hiring 200 nurses", null),
      "General",
    );
    assert.equal(
      categorizeNews("Amazon versus Walmart – the race for faster delivery who pays", null),
      "General",
    );
    assert.equal(
      categorizeNews("Border Patrol agent concedes woman who was driving away", null),
      "General",
    );
    assert.equal(
      categorizeNews("WHO releases new global health tech guidelines", null),
      "Biotechnology & Health Tech",
    );
    assert.equal(
      categorizeNews("Used SUV sales rise after the holiday season", null),
      "General",
    );
    assert.equal(
      categorizeNews("AI startup raises a new funding round", null),
      "Artificial Intelligence",
    );
  });

  it("does not classify ordinary space, cloud, car, or OpenAI mentions as technology", () => {
    for (const title of [
      "Parking space opens near downtown offices",
      "Clouds bring heavy rain to the region",
      "Used car sales rise after the holiday season",
      "OpenAI donates to a local community library",
      "Researchers report a breakthrough in local farming",
      "Local restaurant faces a lawsuit over zoning regulations",
    ]) {
      assert.equal(categorizeNews(title, null), "General", title);
      assert.equal(isTechnologyNews(title, null), false, title);
    }

    assert.equal(
      categorizeNews("Cloud computing providers expand regional data centers", null),
      "Cloud & Data Centers",
    );
    assert.equal(
      categorizeNews("Tesla expands its electric vehicle charging network", null),
      "Electric Vehicles & Automotive Tech",
    );
    assert.equal(
      categorizeNews("Digital Markets Act expands rules for online search", null),
      "Technology Policy & Regulations",
    );
    assert.equal(
      isTechnologyNews("Digital Markets Act expands rules for online search", null),
      true,
    );
    assert.equal(
      categorizeNews("Digital Services Act enforcement begins for online platforms", null),
      "Technology Policy & Regulations",
    );
    assert.equal(
      isTechnologyNews("Digital Services Act enforcement begins for online platforms", null),
      true,
    );
    for (const title of [
      "Council zoning report mentions the Digital Markets Act in passing",
      "Local garden club debates the Digital Services Act",
    ]) {
      assert.equal(categorizeNews(title, null), "General", title);
      assert.equal(isTechnologyNews(title, null), false, title);
    }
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

  it("keeps technology stories involving business or policy and rejects unrelated news", () => {
    assert.equal(
      isTechnologyNews(
        "OpenAI faces a new copyright lawsuit over its AI training data",
        "The case could affect how artificial intelligence companies train models.",
      ),
      true,
    );
    assert.equal(
      isTechnologyNews(
        "Local council changes regulations for neighborhood restaurants",
        "The council also appoints a new chief executive.",
      ),
      false,
    );
    for (const title of [
      "New data protection law affects local businesses",
      "Apple faces a lawsuit over a local restaurant lease",
      "Local businesses face a new privacy regulation",
    ]) {
      assert.equal(categorizeNews(title, null), "General", title);
      assert.equal(isTechnologyNews(title, null), false, title);
    }
    assert.equal(
      isTechnologyNews("Google unveils a new smartphone", null),
      true,
    );
    for (const title of [
      "Google policy affects a neighborhood garden",
      "Apple faces a ban from a local theater",
      "Amazon revenue rises after sales at a local bakery",
    ]) {
      assert.equal(categorizeNews(title, null), "General", title);
      assert.equal(isTechnologyNews(title, null), false, title);
    }
    assert.equal(
      isTechnologyNews("Meta reports quarterly earnings", null),
      true,
    );
    assert.equal(
      categorizeNews("Meta reports quarterly earnings", null),
      "Tech Business & Industry",
    );
    assert.equal(
      isTechnologyNews("Nvidia reports fiscal-year revenue", null),
      true,
    );
    for (const quarter of ["Q1", "Q2", "Q3", "Q4"]) {
      const title = `Meta reports ${quarter} earnings`;
      assert.equal(isTechnologyNews(title, null), true, title);
      assert.equal(categorizeNews(title, null), "Tech Business & Industry", title);
    }
    assert.equal(
      isTechnologyNews("Google Q1 garden restoration project faces delays", null),
      false,
    );
    assert.equal(
      categorizeNews("Google Q1 garden restoration project faces delays", null),
      "General",
    );
    assert.equal(
      categorizeNews("Zoom adds screen sharing controls", null),
      "Technology News",
    );
  });

  it("recognizes DevOps, database, mobile and gaming technology stories", () => {
    assert.equal(
      isTechnologyNews("Terraform modules improve cloud deployment", null),
      true,
    );
    assert.equal(
      categorizeNews("PostgreSQL releases a new database performance update", null),
      "Data Engineering & Analytics",
    );
    assert.equal(
      categorizeNews("Android app introduces Jetpack Compose improvements", null),
      "Mobile App Development",
    );
    assert.equal(
      categorizeNews("Unreal Engine update improves console gaming graphics", null),
      "Software & Platforms",
    );
  });

  it("recognizes the requested hardware, connectivity, quantum, emerging, and robotics topics", () => {
    const cases: Array<[string, string]> = [
      ["DDR5 DRAM and NAND SSDs adopt NVMe storage", "Semiconductors & Chips"],
      ["Advanced silicon wafer packaging improves chip yields", "Semiconductors & Chips"],
      ["USB4 and Thunderbolt docks add eSIM connectivity", "Telecommunications & Networks"],
      ["Bluetooth LE and Wi-Fi 7 enable faster device networking", "Telecommunications & Networks"],
      ["Quantum sensors improve precision measurement", "Emerging Technology & Research"],
      ["Quantum computer demonstrates new qubits", "Emerging Technology & Research"],
      ["Digital twins model factory operations", "Emerging Technology & Research"],
      ["Photonics speeds up data processing", "Emerging Technology & Research"],
      ["Neuromorphic computing chip mimics brain networks", "Emerging Technology & Research"],
      ["Post-quantum cryptography protects network security", "Gadgets & Cybersecurity"],
      ["Quantum-safe cryptography standard is released", "Gadgets & Cybersecurity"],
      ["Robotics SLAM navigation improves factory mapping", "Robotics & Automation"],
      ["End-effectors give industrial robots better handling", "Robotics & Automation"],
      ["Surgical robots receive a new precision control system", "Robotics & Automation"],
      ["Robotic process automation reduces invoice processing time", "Robotics & Automation"],
    ];

    for (const [title, expectedCategory] of cases) {
      assert.equal(categorizeNews(title, null), expectedCategory, title);
      assert.equal(isTechnologyNews(title, null), true, title);
    }
  });
});
