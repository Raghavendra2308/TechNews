import cron from "node-cron";
import { newsSources } from "../config/newsSources";
import { fetchConfiguredRssSource } from "../services/configuredRss.service";
import { fetchConfiguredApiSource } from "../services/configuredApi.service";
import { publishNewsUpdate } from "../services/newsEvents.service";
import { env } from "../config";
import {
  releaseIngestionLock,
  tryAcquireIngestionLock,
} from "../services/ingestion.lock";
import { ApiError } from "../utils/ApiError";

const SOURCE_CONCURRENCY = 5;

interface SourceResult {
  name: string;
  success: boolean;
  articleCount: number;
  durationMs: number;
  error?: unknown;
}

export const runConfiguredNewsIngestion = async (): Promise<void> => {
  if (!tryAcquireIngestionLock()) {
    throw new ApiError(409, "A news ingestion run is already in progress");
  }

  try {
    console.info(
      `Fetching news from ${newsSources.length} configured sources (concurrency=${SOURCE_CONCURRENCY}).`,
    );
    const results: SourceResult[] = new Array(newsSources.length);
    let nextSourceIndex = 0;

    const processSources = async (): Promise<void> => {
      while (nextSourceIndex < newsSources.length) {
        const index = nextSourceIndex;
        nextSourceIndex += 1;
        const { name, sourceType } = newsSources[index];
        const startedAt = Date.now();

        try {
          const articles =
            sourceType === "API"
              ? await fetchConfiguredApiSource(name)
              : await fetchConfiguredRssSource(name);
          results[index] = {
            name,
            success: true,
            articleCount: articles.length,
            durationMs: Date.now() - startedAt,
          };
        } catch (error) {
          results[index] = {
            name,
            success: false,
            articleCount: 0,
            durationMs: Date.now() - startedAt,
            error,
          };
        }
      }
    };

    await Promise.all(
      Array.from(
        { length: Math.min(SOURCE_CONCURRENCY, newsSources.length) },
        () => processSources(),
      ),
    );

    for (const result of results) {
      if (result.success) {
        console.info(
          `${result.name}: fetched ${result.articleCount} recent articles in ${result.durationMs}ms.`,
        );
      } else {
        console.error(
          `${result.name}: source failed after ${result.durationMs}ms.`,
          result.error,
        );
      }
    }

    publishNewsUpdate({
      completedAt: new Date().toISOString(),
      successfulSources: results.filter((result) => result.success).length,
    });
  } finally {
    releaseIngestionLock();
  }
};

export const scheduleNewsFetch = (): void => {
  const cronExpression =
    env.ingestionIntervalMinutes === 60
      ? "0 * * * *"
      : `*/${env.ingestionIntervalMinutes} * * * *`;

  cron.schedule(cronExpression, () => {
    void runConfiguredNewsIngestion().catch((error: unknown) => {
      console.error("Scheduled news ingestion failed:", error);
    });
  });
  console.log(
    `News scheduler started: fetching configured sources every ${env.ingestionIntervalMinutes} minutes.`,
  );
};
