import { createHash } from "node:crypto";
import {
  OfficeEventStatus,
  type Prisma,
} from "../../generated/prisma/client";
import prisma from "../config/db";
import type { OfficeEventInput } from "../validators/officeEvent.validator";
import type { StoredEventImage } from "../services/eventImageStorage.service";

const assetSelect = {
  id: true,
  kind: true,
  storageKey: true,
  originalName: true,
  mimeType: true,
  sizeBytes: true,
  createdAt: true,
} satisfies Prisma.EventAssetSelect;

const publicEventSelect = {
  id: true,
  title: true,
  description: true,
  eventDate: true,
  publishedAt: true,
  assets: {
    select: assetSelect,
    orderBy: { createdAt: "asc" },
  },
} satisfies Prisma.OfficeEventSelect;

const adminEventSelect = {
  ...publicEventSelect,
  status: true,
  createdById: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.OfficeEventSelect;

const getImportFingerprint = (event: OfficeEventInput): string =>
  createHash("sha256")
    .update(
      [
        event.title.normalize("NFKC").trim().toLocaleLowerCase("en"),
        event.description.normalize("NFKC").trim().toLocaleLowerCase("en"),
        event.eventDate?.toISOString() ?? "",
      ].join("\u0000"),
    )
    .digest("hex");

export const findPublishedOfficeEvents = () =>
  prisma.officeEvent.findMany({
    where: { status: OfficeEventStatus.PUBLISHED },
    orderBy: [{ eventDate: "asc" }, { id: "asc" }],
    select: publicEventSelect,
  });

export const findAdminOfficeEvents = () =>
  prisma.officeEvent.findMany({
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    select: adminEventSelect,
  });

export const createOfficeEvent = (
  data: OfficeEventInput,
  createdById: number,
) =>
  prisma.officeEvent.create({
    data: { ...data, createdById },
    select: adminEventSelect,
  });

export const findOfficeEventId = (id: number) =>
  prisma.officeEvent.findUnique({
    where: { id },
    select: { id: true },
  });

export const createOfficeEventAssets = (
  eventId: number,
  images: StoredEventImage[],
) =>
  prisma.$transaction(async (transaction) => {
    await transaction.eventAsset.createMany({
      data: images.map((image) => ({ ...image, eventId })),
    });
    return transaction.eventAsset.findMany({
      where: { eventId },
      select: assetSelect,
      orderBy: { createdAt: "asc" },
    });
  });

export const deleteOfficeEventAsset = (
  eventId: number,
  assetId: number,
) =>
  prisma.$transaction(async (transaction) => {
    const asset = await transaction.eventAsset.findFirst({
      where: { id: assetId, eventId },
      select: { storageKey: true },
    });
    if (!asset) return null;

    await transaction.eventAsset.deleteMany({
      where: { id: assetId, eventId },
    });
    return asset.storageKey;
  });

export const updateOfficeEvent = (id: number, data: OfficeEventInput) =>
  prisma.$transaction(async (transaction) => {
    const update = await transaction.officeEvent.updateMany({
      where: { id },
      data,
    });
    if (update.count === 0) return null;

    return transaction.officeEvent.findUnique({
      where: { id },
      select: adminEventSelect,
    });
  });

export const deleteOfficeEvent = (id: number): Promise<string[] | null> =>
  prisma.$transaction(async (transaction) => {
    const assets = await transaction.eventAsset.findMany({
      where: { eventId: id },
      select: { storageKey: true },
    });
    const deleted = await transaction.officeEvent.deleteMany({ where: { id } });
    return deleted.count > 0
      ? assets.map(({ storageKey }) => storageKey)
      : null;
  });

export const createImportedOfficeEvents = async (
  events: OfficeEventInput[],
  createdById: number,
): Promise<{ created: number; duplicates: number }> => {
  const uniqueEvents = new Map<string, OfficeEventInput>();
  for (const event of events) {
    const fingerprint = getImportFingerprint(event);
    if (!uniqueEvents.has(fingerprint)) uniqueEvents.set(fingerprint, event);
  }

  const result = await prisma.officeEvent.createMany({
    data: [...uniqueEvents.entries()].map(([importFingerprint, event]) => ({
      ...event,
      createdById,
      importFingerprint,
    })),
    skipDuplicates: true,
  });

  return {
    created: result.count,
    duplicates: events.length - result.count,
  };
};

export const setOfficeEventPublished = (
  id: number,
  published: boolean,
) =>
  prisma.$transaction(async (transaction) => {
    const status = published
      ? OfficeEventStatus.PUBLISHED
      : OfficeEventStatus.DRAFT;
    await transaction.officeEvent.updateMany({
      where: { id, status: { not: status } },
      data: {
        status,
        publishedAt: published ? new Date() : null,
      },
    });

    return transaction.officeEvent.findUnique({
      where: { id },
      select: adminEventSelect,
    });
  });
