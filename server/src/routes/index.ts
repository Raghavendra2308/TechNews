import { Router } from "express";
import adminOfficeEventRoutes from "./adminOfficeEvent.routes";
import authRoutes from "./auth.routes";
import officeEventRoutes from "./officeEvent.routes";
import newsRoutes from "./news.routes";
import {
  getCategories,
  getHealth,
  getSources,
} from "../controllers/news.controller";

const router = Router();

router.use("/auth", authRoutes);
router.use("/admin/events", adminOfficeEventRoutes);
router.use("/events", officeEventRoutes);
router.use("/news", newsRoutes);
router.get("/health", getHealth);
router.get("/categories", getCategories);
router.get("/sources", getSources);

export default router;
