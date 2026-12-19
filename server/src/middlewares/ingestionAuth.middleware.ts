import type { RequestHandler } from "express";
import { env } from "../config";
import { ApiError } from "../utils/ApiError";

export const requireIngestionSecret: RequestHandler = (
  request,
  _response,
  next,
) => {
  if (!env.ingestionSecret) {
    next(new ApiError(503, "Ingestion secret is not configured"));
    return;
  }

  const headerSecret = request.header("x-ingestion-secret");
  const authorization = request.header("authorization");
  const bearerSecret =
    authorization?.startsWith("Bearer ") ? authorization.slice(7) : undefined;

  if (headerSecret !== env.ingestionSecret && bearerSecret !== env.ingestionSecret) {
    next(new ApiError(401, "Invalid ingestion secret"));
    return;
  }

  next();
};
