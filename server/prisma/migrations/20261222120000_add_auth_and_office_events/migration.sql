CREATE TYPE "Role" AS ENUM ('ADMIN', 'USER');
CREATE TYPE "OfficeEventStatus" AS ENUM ('DRAFT', 'PUBLISHED');
CREATE TYPE "EventAssetKind" AS ENUM ('IMAGE');

CREATE TABLE "User" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'USER',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuthSession" (
    "id" SERIAL NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "AuthSession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OfficeEvent" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "eventDate" TIMESTAMPTZ(3) NOT NULL,
    "status" "OfficeEventStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMPTZ(3),
    "importFingerprint" TEXT,
    "createdById" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "OfficeEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EventAsset" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "kind" "EventAssetKind" NOT NULL DEFAULT 'IMAGE',
    "storageKey" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventAsset_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "AuthSession_tokenHash_key" ON "AuthSession"("tokenHash");
CREATE INDEX "AuthSession_userId_expiresAt_idx" ON "AuthSession"("userId", "expiresAt");
CREATE UNIQUE INDEX "OfficeEvent_importFingerprint_key" ON "OfficeEvent"("importFingerprint");
CREATE INDEX "OfficeEvent_status_eventDate_idx" ON "OfficeEvent"("status", "eventDate");
CREATE INDEX "OfficeEvent_createdById_idx" ON "OfficeEvent"("createdById");
CREATE UNIQUE INDEX "EventAsset_storageKey_key" ON "EventAsset"("storageKey");
CREATE INDEX "EventAsset_eventId_idx" ON "EventAsset"("eventId");

ALTER TABLE "AuthSession"
    ADD CONSTRAINT "AuthSession_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "OfficeEvent"
    ADD CONSTRAINT "OfficeEvent_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "EventAsset"
    ADD CONSTRAINT "EventAsset_eventId_fkey"
    FOREIGN KEY ("eventId") REFERENCES "OfficeEvent"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
