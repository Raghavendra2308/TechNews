import { z } from "zod";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const DEFAULT_FEATURED_PAGE = 1;
const MAX_LIMIT = 100;
const INVALID_PAGINATION_MESSAGE =
  `page and limit must be positive integers, and limit must not exceed ${MAX_LIMIT}`;

const positiveInteger = z
  .string()
  .regex(/^[1-9]\d*$/, INVALID_PAGINATION_MESSAGE)
  .transform(Number)
  .refine(Number.isSafeInteger, INVALID_PAGINATION_MESSAGE);

const optionalQueryString = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === ""
      ? undefined
      : value,
  z.string().trim().optional(),
);

const searchQuery = optionalQueryString
  .pipe(
    z
      .string()
      .max(200, "search must be a single string up to 200 characters")
      .optional(),
  )
  .refine(
    (search) => search === undefined || search.split(/\s+/).length <= 10,
    "search must contain no more than 10 terms",
  );

export const newsQuerySchema = z
  .object({
    page: z.preprocess(
      (value) => (value === undefined ? String(DEFAULT_PAGE) : value),
      positiveInteger,
    ),
    limit: z.preprocess(
      (value) => (value === undefined ? String(DEFAULT_LIMIT) : value),
      positiveInteger.refine(
        (limit) => limit <= MAX_LIMIT,
        INVALID_PAGINATION_MESSAGE,
      ),
    ),
    featuredPage: z.preprocess(
      (value) =>
        value === undefined ? String(DEFAULT_FEATURED_PAGE) : value,
      positiveInteger,
    ),
    category: optionalQueryString,
    source: optionalQueryString,
    search: searchQuery,
  })
  .superRefine(({ page, limit, featuredPage }, context) => {
    if (!Number.isSafeInteger((page - 1) * limit)) {
      context.addIssue({
        code: "custom",
        path: ["page"],
        message: "Requested page is too large",
      });
    }
    if (!Number.isSafeInteger((featuredPage - 1) * DEFAULT_LIMIT)) {
      context.addIssue({
        code: "custom",
        path: ["featuredPage"],
        message: "Requested featured page is too large",
      });
    }
  });

export type NewsQuery = z.infer<typeof newsQuerySchema>;
