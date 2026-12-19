import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65_535).default(3100),
  DATABASE_URL: z.string().trim().min(1),
  INGESTION_INTERVAL_MINUTES: z.coerce
    .number()
    .int()
    .refine(
      (minutes) => [5, 10, 12, 15, 20, 30, 60].includes(minutes),
      "INGESTION_INTERVAL_MINUTES must be one of 5, 10, 12, 15, 20, 30, or 60",
    )
    .default(30),
  INGESTION_SECRET: z.string().trim().min(16).optional(),
  NEWS_RETENTION_DAYS: z.coerce.number().int().min(1).max(365).default(3),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  const details = result.error.issues
    .map(({ path, message }) => `${path.join(".")}: ${message}`)
    .join("; ");
  throw new Error(`Invalid environment configuration: ${details}`);
}

export const env = {
  port: result.data.PORT,
  databaseUrl: result.data.DATABASE_URL,
  ingestionIntervalMinutes: result.data.INGESTION_INTERVAL_MINUTES,
  ingestionSecret: result.data.INGESTION_SECRET,
  newsRetentionDays: result.data.NEWS_RETENTION_DAYS,
};
