import { Router } from "express";
import {
  createAdminEvent,
  deleteAdminEvent,
  listAdminEvents,
  deleteAdminEventImage,
  importAdminEvents,
  publishAdminEvent,
  unpublishAdminEvent,
  uploadAdminEventImages,
  updateAdminEvent,
} from "../controllers/officeEvent.controller";
import {
  parseOfficeImageUpload,
  parseOfficeSpreadsheetUpload,
} from "../middlewares/officeEventUpload.middleware";
import {
  requireAdmin,
  requireAuth,
  requireCsrfToken,
  requireSecureTransport,
} from "../middlewares/auth.middleware";

const router = Router();

router.use((_request, response, next) => {
  response.setHeader("Cache-Control", "no-store");
  next();
});
router.use(requireSecureTransport, requireAuth, requireAdmin);

router.get("/", listAdminEvents);
router.post(
  "/import",
  requireCsrfToken,
  parseOfficeSpreadsheetUpload,
  importAdminEvents,
);
router.post("/", requireCsrfToken, createAdminEvent);
router.post(
  "/:id/images",
  requireCsrfToken,
  parseOfficeImageUpload,
  uploadAdminEventImages,
);
router.delete("/:id/images/:assetId", requireCsrfToken, deleteAdminEventImage);
router.put("/:id", requireCsrfToken, updateAdminEvent);
router.delete("/:id", requireCsrfToken, deleteAdminEvent);
router.post("/:id/publish", requireCsrfToken, publishAdminEvent);
router.post("/:id/unpublish", requireCsrfToken, unpublishAdminEvent);

export default router;
