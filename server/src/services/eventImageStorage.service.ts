import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "../config";
import { ApiError } from "../utils/ApiError";

const imageTypes = [
  {
    mimeType: "image/jpeg",
    extension: "jpg",
    matches: (buffer: Buffer) =>
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff,
  },
  {
    mimeType: "image/png",
    extension: "png",
    matches: (buffer: Buffer) =>
      buffer.length >= 8 &&
      buffer.subarray(0, 8).equals(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      ),
  },
  {
    mimeType: "image/webp",
    extension: "webp",
    matches: (buffer: Buffer) =>
      buffer.length >= 12 &&
      buffer.toString("ascii", 0, 4) === "RIFF" &&
      buffer.toString("ascii", 8, 12) === "WEBP",
  },
] as const;

export const identifyEventImage = (
  buffer: Buffer,
): { mimeType: string; extension: string } | null => {
  const imageType = imageTypes.find(({ matches }) => matches(buffer));
  return imageType
    ? { mimeType: imageType.mimeType, extension: imageType.extension }
    : null;
};

const sanitizeOriginalName = (name: string): string => {
  const basename = name.replaceAll("\\", "/").split("/").pop() ?? "image";
  const sanitized = basename.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return (sanitized || "image").slice(0, 255);
};

export interface StoredEventImage {
  storageKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

export const storeEventImage = async (
  buffer: Buffer,
  originalName: string,
): Promise<StoredEventImage> => {
  const type = identifyEventImage(buffer);
  if (!type) {
    throw new ApiError(400, "Only JPEG, PNG, and WebP images are supported");
  }

  const storageKey = `${randomUUID()}.${type.extension}`;
  await mkdir(env.eventImagesDir, { recursive: true });
  await writeFile(path.join(env.eventImagesDir, storageKey), buffer, {
    flag: "wx",
  });

  return {
    storageKey,
    originalName: sanitizeOriginalName(originalName),
    mimeType: type.mimeType,
    sizeBytes: buffer.length,
  };
};

export const removeStoredEventImage = async (
  storageKey: string,
): Promise<void> => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/.test(storageKey)) {
    throw new Error("Stored event image has an invalid storage key");
  }
  await rm(path.join(env.eventImagesDir, storageKey), { force: true });
};
