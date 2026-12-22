import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import type { RequestHandler } from "express";
import {
  clearAuthCookies,
  createCsrfToken,
  hashSessionToken,
  setCsrfCookie,
  setSessionCookie,
  SESSION_COOKIE_NAME,
} from "../middlewares/auth.middleware";
import {
  createAuthSession,
  deleteAuthSession,
  deleteExpiredAuthSessions,
  findUserForLogin,
} from "../models/user.model";
import { loginSchema } from "../validators/auth.validator";
import { ApiError } from "../utils/ApiError";

const SESSION_TTL_MS = 8 * 60 * 60 * 1_000;

const getSessionToken = (cookieHeader: string | undefined): string | undefined => {
  if (!cookieHeader) return undefined;

  const prefix = `${SESSION_COOKIE_NAME}=`;
  for (const part of cookieHeader.split(";")) {
    const cookie = part.trim();
    if (cookie.startsWith(prefix)) return cookie.slice(prefix.length);
  }
  return undefined;
};

export const issueCsrfToken: RequestHandler = (_request, response) => {
  const csrfToken = createCsrfToken();
  setCsrfCookie(response, csrfToken);
  response.setHeader("Cache-Control", "no-store");
  response.status(200).json({ success: true, csrfToken });
};

export const login: RequestHandler = async (request, response) => {
  const parsed = loginSchema.safeParse(request.body);
  if (!parsed.success) {
    throw new ApiError(400, "Enter a valid email and password");
  }

  const user = await findUserForLogin(parsed.data.email);
  if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
    throw new ApiError(401, "Invalid email or password");
  }

  await deleteExpiredAuthSessions();
  const token = randomBytes(32).toString("base64url");
  await createAuthSession(
    user.id,
    hashSessionToken(token),
    new Date(Date.now() + SESSION_TTL_MS),
  );

  const csrfToken = createCsrfToken();
  setSessionCookie(response, token);
  setCsrfCookie(response, csrfToken);
  response.setHeader("Cache-Control", "no-store");
  response.status(200).json({
    success: true,
    user: { id: user.id, email: user.email, role: user.role },
    csrfToken,
  });
};

export const logout: RequestHandler = async (request, response) => {
  const token = getSessionToken(request.headers.cookie);
  if (token) {
    await deleteAuthSession(hashSessionToken(token));
  }

  clearAuthCookies(response);
  response.status(200).json({ success: true });
};

export const currentUser: RequestHandler = (request, response) => {
  if (!request.authUser) {
    throw new ApiError(401, "Authentication required");
  }

  response.setHeader("Cache-Control", "no-store");
  response.status(200).json({
    success: true,
    user: request.authUser,
  });
};
