import type { RequestHandler } from "express";
import type { ParamsDictionary } from "express-serve-static-core";
import type { ParsedQs } from "qs";
import { fetchConfiguredRssSource } from "../services/configuredRss.service";
import { getNewsPage } from "../services/newsQuery.service";
import type { NewsQuery } from "../validators/news.validator";
import type { ValidatedQueryLocals } from "../middlewares/validateQuery";
import {
  checkDatabaseHealth,
  findNewsArticleById,
  findNewsCategories,
  findNewsSources,
} from "../models/news.model";
import { runConfiguredNewsIngestion } from "../jobs/news.scheduler";
import { ApiError } from "../utils/ApiError";
import { withIngestionLock } from "../services/ingestion.lock";
import type { Article } from "../types/article.types";

type NewsQueryLocals = ValidatedQueryLocals<NewsQuery>; 

export const listNews: RequestHandler<
  ParamsDictionary,
  unknown,
  unknown,
  ParsedQs,
  NewsQueryLocals
> = async (_request, response) => {
  const result = await getNewsPage(response.locals.validatedQuery);
  response.status(200).json(result);
};

type IngestionLockRunner = <T>(run: () => Promise<T>) => Promise<T>;

export const createFetchArsTechnicaNewsHandler = (
  fetchSource: (sourceName: string) => Promise<Article[]> =
    fetchConfiguredRssSource,
  runWithLock: IngestionLockRunner = withIngestionLock,
): RequestHandler =>
  async (_request, response) => {
    const articles = await runWithLock(() =>
      fetchSource("Ars Technica"),
    );
    response.status(200).json({
      success: true,
      total: articles.length,
      data: articles,
    });
  };

export const fetchArsTechnicaNews =
  createFetchArsTechnicaNewsHandler();

export const getNewsById: RequestHandler = async (request, response) => {
  const id = Number(request.params.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new ApiError(400, "News id must be a positive integer");
  }
  const article = await findNewsArticleById(id);
  if (!article) {
    throw new ApiError(404, "News article not found");
  }
  response.status(200).json({ success: true, data: article });
};

export const getCategories: RequestHandler = async (_request, response) => {
  response.status(200).json({
    success: true,
    data: await findNewsCategories(),
  });
};

export const getSources: RequestHandler = async (_request, response) => {
  response.status(200).json({
    success: true,
    data: await findNewsSources(),
  });
};

export const getHealth: RequestHandler = async (_request, response) => {
  try {
    await checkDatabaseHealth();
    response.status(200).json({
      success: true,
      status: "ok",
      database: "connected",
    });
  } catch {
    console.error("Database health check failed.");
    throw new ApiError(503, "Database unavailable");
  }
};

export const ingestNews: RequestHandler = async (_request, response) => {
  await runConfiguredNewsIngestion();
  response.status(202).json({
    success: true,
    message: "News ingestion completed",
  });
};
