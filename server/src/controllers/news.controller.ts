import type { RequestHandler } from "express";
import type { ParamsDictionary } from "express-serve-static-core";
import type { ParsedQs } from "qs";
import { fetchConfiguredRssSource } from "../services/configuredRss.service";
import { getNewsPage } from "../services/newsQuery.service";
import type { NewsQuery } from "../validators/news.validator";
import type { ValidatedQueryLocals } from "../middlewares/validateQuery";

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

export const fetchArsTechnicaNews: RequestHandler = async (
  _request,
  response,
) => {
  const articles = await fetchConfiguredRssSource("Ars Technica");
  response.status(200).json({
    success: true,
    total: articles.length,
    data: articles,
  });
};
