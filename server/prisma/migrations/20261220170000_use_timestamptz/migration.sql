ALTER TABLE "public"."NewsSource"
  ALTER COLUMN "createdAt" TYPE TIMESTAMPTZ(3)
  USING "createdAt" AT TIME ZONE current_setting('TimeZone');

ALTER TABLE "public"."News"
  ALTER COLUMN "publishedAt" TYPE TIMESTAMPTZ(3)
  USING "publishedAt" AT TIME ZONE current_setting('TimeZone'),
  ALTER COLUMN "createdAt" TYPE TIMESTAMPTZ(3)
  USING "createdAt" AT TIME ZONE current_setting('TimeZone');

DROP INDEX IF EXISTS "public"."News_titleHash_idx";
