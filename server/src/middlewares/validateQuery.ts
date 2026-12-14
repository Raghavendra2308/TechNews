import type { RequestHandler } from "express";
import type { ParamsDictionary } from "express-serve-static-core";
import type { ParsedQs } from "qs";
import type { z } from "zod";
import { ApiError } from "../utils/ApiError";

export type ValidatedQueryLocals<T> = {
  validatedQuery: T;
};

export const validateQuery = <T extends z.ZodType>(
  schema: T,
): RequestHandler<
  ParamsDictionary,
  unknown,
  unknown,
  ParsedQs,
  ValidatedQueryLocals<z.infer<T>>
> => (request, response, next) => {
  const result = schema.safeParse(request.query);

  if (!result.success) {
    next(
      new ApiError(
        400,
        result.error.issues[0]?.message ?? "Invalid query parameters",
      ),
    );
    return;
  }

  response.locals.validatedQuery = result.data;
  next();
};
