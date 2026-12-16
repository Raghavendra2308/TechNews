import { Router } from "express";
import { fetchArsTechnicaNews, listNews } from "../controllers/news.controller";
import { streamNewsUpdates } from "../controllers/newsEvents.controller";
import { validateQuery } from "../middlewares/validateQuery";
import { newsQuerySchema } from "../validators/news.validator";

const router = Router();

router.get("/ars-technica", fetchArsTechnicaNews);
router.get("/events", streamNewsUpdates);
router.get("/", validateQuery(newsQuerySchema), listNews);

export default router;
