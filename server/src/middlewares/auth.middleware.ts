import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { RequestHandler, Response } from "express";
import { Role } from "../../generated/prisma/client";
import { env } from "../config";
import { findAuthSession } from "../models/user.model";
import { ApiError } from "../utils/ApiError";

const SESSION_TTL_SECONDS = 8 * 60 * 60;
const isProduction = process.env.NODE_ENV === "production";
export const SESSION_COOKIE_NAME = isProduction
  ? "__Host-techfeed_session"
  : "techfeed_session";
export const CSRF_COOKIE_NAME = isProduction
  ? "__Host-techfeed_csrf"
  : "techfeed_csrf";

export const hashSessionToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");

export const createCsrfToken = (): string =>
  randomBytes(32).toString("hex");

const getCookie = (request: Parameters<RequestHandler>[0], name: string) => {
  const cookieHeader = request.headers.cookie;
  if (!cookieHeader) return undefined;

  const prefix = `${name}=`;
  for (const part of cookieHeader.split(";")) {
    const cookie = part.trim();
    if (cookie.startsWith(prefix)) return cookie.slice(prefix.length);
  }
  return undefined;
};

const serializeCookie = (
  name: string,
  value: string,
  maxAgeSeconds: number,
): string => {
  const attributes = [
    `${name}=${value}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isProduction) attributes.push("Secure");
  return attributes.join("; ");
};

export const setSessionCookie = (response: Response, token: string): void => {
  response.append(
    "Set-Cookie",
    serializeCookie(SESSION_COOKIE_NAME, token, SESSION_TTL_SECONDS),
  );
};

export const setCsrfCookie = (response: Response, token: string): void => {
  response.append(
    "Set-Cookie",
    serializeCookie(CSRF_COOKIE_NAME, token, SESSION_TTL_SECONDS),
  );
};

export const clearAuthCookies = (response: Response): void => {
  for (const name of [SESSION_COOKIE_NAME, CSRF_COOKIE_NAME]) {
    const attributes = [
      `${name}=`,
      "Path=/",
      "HttpOnly",
      "SameSite=Strict",
      "Max-Age=0",
      "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
    ];
    if (isProduction) attributes.push("Secure");
    response.append("Set-Cookie", attributes.join("; "));
  }
};

export const requireSecureTransport: RequestHandler = (
  request,
  _response,
  next,
) => {
  if (isProduction && !request.secure) {
    next(new ApiError(400, "Admin authentication requires HTTPS"));
    return;
  }
  next();
};

export const requireCsrfToken: RequestHandler = (
  request,
  _response,
  next,
) => {
  const cookieToken = getCookie(request, CSRF_COOKIE_NAME);
  const headerToken = request.header("x-csrf-token");
  const requestOrigin = request.header("origin");
  const currentOrigin = `${request.protocol}://${request.get("host")}`;
  const originIsAllowed =
    !requestOrigin ||
    requestOrigin === currentOrigin ||
    env.corsOrigins.includes(requestOrigin);

  if (
    !originIsAllowed ||
    !cookieToken ||
    !headerToken ||
    cookieToken.length !== headerToken.length ||
    !timingSafeEqual(Buffer.from(cookieToken), Buffer.from(headerToken))
  ) {
    next(new ApiError(403, "Invalid CSRF token or request origin"));
    return;
  }

  next();
};

export const requireAuth: RequestHandler = async (
  request,
  _response,
  next,
) => {
  const token = getCookie(request, SESSION_COOKIE_NAME);
  if (!token) {
    next(new ApiError(401, "Authentication required"));
    return;
  }

  const session = await findAuthSession(hashSessionToken(token));
  if (!session) {
    next(new ApiError(401, "Authentication required"));
    return;
  }

  if (session.expiresAt.getTime() <= Date.now()) {
    next(new ApiError(401, "Authentication required"));
    return;
  }

  request.authUser = session.user;
  next();
};

export const requireAdmin: RequestHandler = (request, _response, next) => {
  if (!request.authUser) {
    next(new ApiError(401, "Authentication required"));
    return;
  }
  if (request.authUser.role !== Role.ADMIN) {
    next(new ApiError(403, "Admin access required"));
    return;
  }
  next();
};
