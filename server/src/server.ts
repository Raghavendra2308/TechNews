import cron from "node-cron";
import app from "./app";
import { env } from "./config";
import { connectDB, disconnectDB } from "./config/db";
import {
  runConfiguredNewsIngestion,
  scheduleNewsFetch,
} from "./jobs/news.scheduler";
import { cleanUpOldNews } from "./services/newsCleanUp.service";
import { backfillNewsCategories } from "./services/newsBackfill.service";
import { ensureNewsSourcesExist } from "./services/newsSource.service";

const startServer = async (): Promise<void> => {
  await connectDB();
  await ensureNewsSourcesExist();
  await backfillNewsCategories();
  await cleanUpOldNews();

  cron.schedule(
    "0 0 * * *",
    async () => {
      try {
        await cleanUpOldNews();
      } catch (error) {
        console.error("Scheduled news cleanup failed:", error);
      }
    },
    { timezone: "Asia/Kolkata" },
  );

  scheduleNewsFetch();
  app.listen(env.port, () => {
    console.info(`Server listening on port ${env.port}.`);
  });
  void runConfiguredNewsIngestion().catch((error: unknown) => {
    console.error("Startup news ingestion failed:", error);
  });
};

void startServer().catch(async (error: unknown) => {
  console.error("Server startup failed:", error);
  try {
    await disconnectDB();
  } catch (disconnectError) {
    console.error("Failed to disconnect from the database:", disconnectError);
  }
  process.exitCode = 1;
});
