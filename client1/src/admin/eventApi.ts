import axios from "axios";
import { API_BASE_URL } from "../newsApi";
import { getCsrfHeaders } from "./authApi";

export type OfficeEventStatus = "DRAFT" | "PUBLISHED";

export interface OfficeEventAsset {
  id: number;
  kind: "IMAGE";
  storageKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface OfficeEvent {
  id: number;
  title: string;
  description: string;
  eventDate: string | null;
  publishedAt: string | null;
  status: OfficeEventStatus;
  createdById: number;
  createdAt: string;
  updatedAt: string;
  assets: OfficeEventAsset[];
}

export type PublicOfficeEvent = Pick<
  OfficeEvent,
  "id" | "title" | "description" | "eventDate" | "publishedAt" | "assets"
>;

export interface OfficeEventInput {
  title?: string;
  description?: string;
  eventDate?: string;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export interface OfficeEventImportResult {
  created: number;
  duplicates: number;
  errors: string[];
}

const UPLOAD_TIMEOUT_MS = 60_000;

const eventClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 10_000,
});

export const isOfficeEventCurrentOrUpcoming = (
  eventDateValue: string | null,
  now: Date = new Date(),
): boolean => {
  if (!eventDateValue) return true;
  const eventDate = new Date(eventDateValue);
  if (Number.isNaN(eventDate.getTime())) return false;
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );
  return eventDate.getTime() >= startOfToday.getTime();
};

export const getOfficeEventImageUrl = (storageKey: string): string => {
  const apiOrigin = new URL(API_BASE_URL, window.location.origin).origin;
  return new URL(
    `/images/events/${encodeURIComponent(storageKey)}`,
    apiOrigin,
  ).toString();
};

export const fetchAdminEvents = async (): Promise<OfficeEvent[]> => {
  const response = await eventClient.get<ApiResponse<OfficeEvent[]>>(
    "/admin/events",
  );
  return response.data.data;
};

export const fetchPublishedOfficeEvents = async (): Promise<
  PublicOfficeEvent[]
> => {
  const response = await eventClient.get<ApiResponse<PublicOfficeEvent[]>>(
    "/events",
  );
  return response.data.data;
};

export const createOfficeEvent = async (
  event: OfficeEventInput,
): Promise<OfficeEvent> => {
  const response = await eventClient.post<ApiResponse<OfficeEvent>>(
    "/admin/events",
    event,
    { headers: await getCsrfHeaders() },
  );
  return response.data.data;
};

export const updateOfficeEvent = async (
  id: number,
  event: OfficeEventInput,
): Promise<OfficeEvent> => {
  const response = await eventClient.put<ApiResponse<OfficeEvent>>(
    `/admin/events/${id}`,
    event,
    { headers: await getCsrfHeaders() },
  );
  return response.data.data;
};

export const uploadOfficeEventImages = async (
  id: number,
  files: File[],
): Promise<OfficeEventAsset[]> => {
  const body = new FormData();
  for (const file of files) body.append("images", file);
  const response = await eventClient.post<ApiResponse<OfficeEventAsset[]>>(
    `/admin/events/${id}/images`,
    body,
    {
      headers: await getCsrfHeaders(),
      timeout: UPLOAD_TIMEOUT_MS,
    },
  );
  return response.data.data;
};

export const deleteOfficeEventImage = async (
  eventId: number,
  assetId: number,
): Promise<void> => {
  await eventClient.delete(`/admin/events/${eventId}/images/${assetId}`, {
    headers: await getCsrfHeaders(),
  });
};

export const importOfficeEvents = async (
  file: File,
): Promise<OfficeEventImportResult> => {
  const body = new FormData();
  body.append("file", file);
  try {
    const response = await eventClient.post<
      ApiResponse<OfficeEventImportResult>
    >("/admin/events/import", body, {
      headers: await getCsrfHeaders(),
      timeout: UPLOAD_TIMEOUT_MS,
    });
    return response.data.data;
  } catch (error) {
    if (axios.isAxiosError(error) && isRecord(error.response?.data)) {
      const { message, errors } = error.response.data;
      const rowErrors = Array.isArray(errors)
        ? errors.filter((item): item is string => typeof item === "string")
        : [];
      if (typeof message === "string" && rowErrors.length > 0) {
        throw new Error(
          `${message} ${rowErrors.slice(0, 3).join(" ")}`,
        );
      }
    }
    throw error;
  }
};

export const deleteOfficeEvent = async (id: number): Promise<void> => {
  await eventClient.delete(`/admin/events/${id}`, {
    headers: await getCsrfHeaders(),
  });
};

export const publishOfficeEvent = async (
  id: number,
): Promise<OfficeEvent> => {
  const response = await eventClient.post<ApiResponse<OfficeEvent>>(
    `/admin/events/${id}/publish`,
    {},
    { headers: await getCsrfHeaders() },
  );
  return response.data.data;
};

export const unpublishOfficeEvent = async (
  id: number,
): Promise<OfficeEvent> => {
  const response = await eventClient.post<ApiResponse<OfficeEvent>>(
    `/admin/events/${id}/unpublish`,
    {},
    { headers: await getCsrfHeaders() },
  );
  return response.data.data;
};
