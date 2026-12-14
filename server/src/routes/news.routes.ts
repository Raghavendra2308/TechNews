import { Router } from "express";
import { fetchArsTechnicaNews, listNews } from "../controllers/news.controller";
import { validateQuery } from "../middlewares/validateQuery";
import { newsQuerySchema } from "../validators/news.validator";

const router = Router();

router.get("/ars-technica", fetchArsTechnicaNews);
router.get("/", validateQuery(newsQuerySchema), listNews);

export default router;
