import { Router } from "express";
import { streamOfficeEventUpdates } from "../controllers/officeEventEvents.controller";
import { listPublishedEvents } from "../controllers/officeEvent.controller";

const router = Router();

router.get("/stream", streamOfficeEventUpdates);
router.get("/", listPublishedEvents);

export default router;
