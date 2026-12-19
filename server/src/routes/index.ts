import { Router } from "express";
import newsRoutes from "./news.routes";
import {
  getCategories,
  getHealth,
  getSources,
} from "../controllers/news.controller";

const router = Router();

router.use("/news", newsRoutes);
router.get("/health", getHealth);
router.get("/categories", getCategories);
router.get("/sources", getSources);

export default router;
