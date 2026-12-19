ALTER TABLE "public"."News"
ADD COLUMN "normalizedUrl" TEXT,
ADD COLUMN "titleHash" TEXT;

CREATE UNIQUE INDEX "News_normalizedUrl_key"
ON "public"."News"("normalizedUrl");

CREATE INDEX "News_titleHash_idx"
ON "public"."News"("titleHash");
