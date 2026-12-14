import express, { Request, Response } from "express";
import cors from "cors";
import helmet from "helmet";
import cron from "node-cron";

import { fetchArsTechnicalNews } from "./services/arsTechnica.service";
import { ensureNewsSourcesExist } from "./services/newsSource.servive";
import { cleanUpOldNews } from "./services/newsCleanUp.service";
import { backfillNewsCategories } from "./services/newsBackfill.service";
import { scheduleNewsFetch } from "./jobs/news.scheduler";
import newsRoutes from "./routes/news.routes";
import { connectDB } from "./config/prisma";

const PORT = process.env.PORT || 3000;
const app = express();

app.use(cors());
app.use(helmet());
app.use(express.json());

app.use("/api/news", newsRoutes);

app.get("/api/news/ars-technica", async (_req: Request, res: Response) => {
  try {
    const articles = await fetchArsTechnicalNews();
    res.status(200).json({
      success: true,
      total: articles.length,
      data: articles,
    });
  } catch (error) {
    console.log("Error fetching Ars Technica news:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch Ars Technica news",
    });
  }
});

const startServer = async () => {
  await connectDB();
  await ensureNewsSourcesExist();
  await backfillNewsCategories();
  await cleanUpOldNews();

  // Schedule cleanup every day at midnight
  cron.schedule("0 0 * * *", async () => {
    await cleanUpOldNews();
  });

  scheduleNewsFetch();

  app.listen(PORT, () => {
    console.log(`Server Running On Port ${PORT}`);
  });
};

startServer();
