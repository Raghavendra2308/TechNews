import { Router } from "express";
import {
  fetchArsTechnicaNews,
  getCategories,
  getHealth,
  getNewsById,
  getSources,
  ingestNews,
  listNews,
} from "../controllers/news.controller";
import { streamNewsUpdates } from "../controllers/newsEvents.controller";
import { validateQuery } from "../middlewares/validateQuery";
import { newsQuerySchema } from "../validators/news.validator";
import { requireIngestionSecret } from "../middlewares/ingestionAuth.middleware";

const router = Router();

router.get("/ars-technica", fetchArsTechnicaNews);
router.get("/events", streamNewsUpdates);
router.post("/ingest", requireIngestionSecret, ingestNews);
router.get("/health", getHealth);
router.get("/categories", getCategories);
router.get("/sources", getSources);
router.get("/:id", getNewsById);
router.get("/", validateQuery(newsQuerySchema), listNews);

export default router;
