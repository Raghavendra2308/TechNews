import cron from "node-cron";
import { newsSources } from "../config/newsSources";
import { fetchConfiguredRssSource } from "../services/configuredRss.service";
import { publishNewsUpdate } from "../services/newsEvents.service";

export const runConfiguredNewsIngestion = async (): Promise<void> => {
  console.log("Fetching news from configured RSS sources...");
  const results = await Promise.all(
    newsSources.map(({ name }) => {
      const startedAt = Date.now();

      return fetchConfiguredRssSource(name).then(
        (articles) => ({
          name,
          success: true as const,
          articleCount: articles.length,
          durationMs: Date.now() - startedAt,
        }),
        (error: unknown) => ({
          name,
          success: false as const,
          durationMs: Date.now() - startedAt,
          error,
        }),
      );
    }),
  );

  for (const result of results) {
    if (result.success) {
      console.log(
        `${result.name}: fetched ${result.articleCount} recent articles in ${result.durationMs}ms.`,
      );
    } else {
      console.error(
        `Error fetching ${result.name} news after ${result.durationMs}ms:`,
        result.error,
      );
    }
  }

  publishNewsUpdate({
    completedAt: new Date().toISOString(),
    successfulSources: results.filter((result) => result.success).length,
  });
};

export const scheduleNewsFetch = (): void => {
  cron.schedule("*/30 * * * *", () => {
    void runConfiguredNewsIngestion().catch((error: unknown) => {
      console.error("Scheduled news ingestion failed:", error);
    });
  });
  console.log(
    "News scheduler started: fetching configured RSS sources every 30 minutes.",
  );
};
