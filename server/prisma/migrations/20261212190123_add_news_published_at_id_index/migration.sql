-- CreateIndex
CREATE INDEX "News_publishedAt_id_idx" ON "public"."News"("publishedAt" DESC, "id" DESC);
