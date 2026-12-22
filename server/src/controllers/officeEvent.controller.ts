import type { Request, RequestHandler } from "express";
import {
  createImportedOfficeEvents,
  createOfficeEvent,
  createOfficeEventAssets,
  deleteOfficeEvent,
  deleteOfficeEventAsset,
  findOfficeEventId,
  findAdminOfficeEvents,
  findPublishedOfficeEvents,
  setOfficeEventPublished,
  updateOfficeEvent,
} from "../models/officeEvent.model";
import { ApiError } from "../utils/ApiError";
import {
  removeStoredEventImage,
  storeEventImage,
} from "../services/eventImageStorage.service";
import { publishOfficeEventUpdate } from "../services/officeEventEvents.service";
import { parseOfficeEventWorkbook } from "../services/officeEventImport.service";
import type { StoredEventImage } from "../services/eventImageStorage.service";
import {
  createOfficeEventSchema,
  officeEventIdSchema,
  updateOfficeEventSchema,
} from "../validators/officeEvent.validator";

const readEventId = (request: Request): number => {
  const parsed = officeEventIdSchema.safeParse(request.params.id);
  if (!parsed.success) {
    throw new ApiError(
      400,
      parsed.error.issues[0]?.message ?? "Invalid event id",
    );
  }
  return parsed.data;
};

const readAssetId = (request: Request): number => {
  const parsed = officeEventIdSchema.safeParse(request.params.assetId);
  if (!parsed.success) {
    throw new ApiError(
      400,
      parsed.error.issues[0]?.message ?? "Invalid event image id",
    );
  }
  return parsed.data;
};

const parseEventBody = (
  body: unknown,
  schema: typeof createOfficeEventSchema,
) => {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError(
      400,
      parsed.error.issues[0]?.message ?? "Invalid event data",
    );
  }
  return parsed.data;
};

export const listPublishedEvents: RequestHandler = async (_request, response) => {
  response.setHeader("Cache-Control", "no-store");
  response.status(200).json({
    success: true,
    data: await findPublishedOfficeEvents(),
  });
};

export const listAdminEvents: RequestHandler = async (_request, response) => {
  response.status(200).json({
    success: true,
    data: await findAdminOfficeEvents(),
  });
};

export const createAdminEvent: RequestHandler = async (request, response) => {
  const adminId = request.authUser?.id;
  if (adminId === undefined) {
    throw new ApiError(401, "Authentication required");
  }

  const event = await createOfficeEvent(
    parseEventBody(request.body, createOfficeEventSchema),
    adminId,
  );
  publishOfficeEventUpdate();
  response.status(201).json({ success: true, data: event });
};

export const updateAdminEvent: RequestHandler = async (request, response) => {
  const event = await updateOfficeEvent(
    readEventId(request),
    parseEventBody(request.body, updateOfficeEventSchema),
  );
  if (!event) {
    throw new ApiError(404, "Office event not found");
  }
  publishOfficeEventUpdate();
  response.status(200).json({ success: true, data: event });
};

export const deleteAdminEvent: RequestHandler = async (request, response) => {
  const storageKeys = await deleteOfficeEvent(readEventId(request));
  if (!storageKeys) {
    throw new ApiError(404, "Office event not found");
  }
  publishOfficeEventUpdate();
  await Promise.all(storageKeys.map(removeStoredEventImage));
  response.status(200).json({ success: true });
};

export const publishAdminEvent: RequestHandler = async (request, response) => {
  const event = await setOfficeEventPublished(readEventId(request), true);
  if (!event) {
    throw new ApiError(404, "Office event not found");
  }
  publishOfficeEventUpdate();
  response.status(200).json({ success: true, data: event });
};

export const unpublishAdminEvent: RequestHandler = async (
  request,
  response,
) => {
  const event = await setOfficeEventPublished(readEventId(request), false);
  if (!event) {
    throw new ApiError(404, "Office event not found");
  }
  publishOfficeEventUpdate();
  response.status(200).json({ success: true, data: event });
};

export const uploadAdminEventImages: RequestHandler = async (
  request,
  response,
) => {
  const eventId = readEventId(request);
  if (!(await findOfficeEventId(eventId))) {
    throw new ApiError(404, "Office event not found");
  }

  const files = request.files;
  if (!Array.isArray(files) || files.length === 0) {
    throw new ApiError(400, "Select at least one image");
  }

  const storedImages: StoredEventImage[] = [];
  let assets;
  try {
    for (const file of files) {
      storedImages.push(await storeEventImage(file.buffer, file.originalname));
    }
    assets = await createOfficeEventAssets(eventId, storedImages);
  } catch (error) {
    const cleanupResults = await Promise.allSettled(
      storedImages.map(({ storageKey }) => removeStoredEventImage(storageKey)),
    );
    if (cleanupResults.some((result) => result.status === "rejected")) {
      console.error("Failed to clean up event images after an upload error.");
    }
    throw error;
  }
  publishOfficeEventUpdate();
  response.status(201).json({ success: true, data: assets });
};

export const deleteAdminEventImage: RequestHandler = async (
  request,
  response,
) => {
  const storageKey = await deleteOfficeEventAsset(
    readEventId(request),
    readAssetId(request),
  );
  if (!storageKey) {
    throw new ApiError(404, "Office event image not found");
  }
  publishOfficeEventUpdate();
  await removeStoredEventImage(storageKey);
  response.status(200).json({ success: true });
};

export const importAdminEvents: RequestHandler = async (request, response) => {
  const adminId = request.authUser?.id;
  if (adminId === undefined) {
    throw new ApiError(401, "Authentication required");
  }
  const file = request.file;
  if (!file) {
    throw new ApiError(400, "Select an .xlsx or .csv workbook to import");
  }

  const parsed = await parseOfficeEventWorkbook(file.buffer, file.originalname);
  if (parsed.events.length === 0) {
    response.status(400).json({
      success: false,
      message: "No valid event rows were found.",
      errors: parsed.errors,
    });
    return;
  }

  const imported = await createImportedOfficeEvents(parsed.events, adminId);
  if (imported.created > 0) publishOfficeEventUpdate();
  response.status(200).json({
    success: true,
    data: { ...imported, errors: parsed.errors },
  });
};
