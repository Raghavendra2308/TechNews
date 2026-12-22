import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  currentUser,
  issueCsrfToken,
  login,
  logout,
} from "../controllers/auth.controller";
import {
  requireAuth,
  requireCsrfToken,
  requireSecureTransport,
} from "../middlewares/auth.middleware";

const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1_000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_request, response) => {
    response.status(429).json({
      success: false,
      message: "Too many login attempts; try again later",
    });
  },
});

const router = Router();

router.get("/csrf", requireSecureTransport, issueCsrfToken);
router.post(
  "/login",
  requireSecureTransport,
  loginRateLimit,
  requireCsrfToken,
  login,
);
router.post("/logout", requireSecureTransport, requireCsrfToken, logout);
router.get("/me", requireSecureTransport, requireAuth, currentUser);

export default router;
