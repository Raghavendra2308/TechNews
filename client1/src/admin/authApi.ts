import axios from "axios";
import { API_BASE_URL } from "../newsApi";

export interface AuthUser {
  id: number;
  email: string;
  role: "ADMIN" | "USER";
}

interface LoginResponse {
  user: AuthUser;
  csrfToken: string;
}

const authClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 10_000,
});

let csrfToken: string | null = null;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const parseUser = (value: unknown): AuthUser => {
  if (
    !isRecord(value) ||
    typeof value.id !== "number" ||
    typeof value.email !== "string" ||
    (value.role !== "ADMIN" && value.role !== "USER")
  ) {
    throw new Error("The authentication service returned an invalid user.");
  }
  return { id: value.id, email: value.email, role: value.role };
};

const parseLoginResponse = (value: unknown): LoginResponse => {
  if (!isRecord(value) || typeof value.csrfToken !== "string") {
    throw new Error("The authentication service returned an invalid response.");
  }
  return { user: parseUser(value.user), csrfToken: value.csrfToken };
};

const fetchCsrfToken = async (): Promise<string> => {
  const response = await authClient.get<unknown>("/auth/csrf");
  if (!isRecord(response.data) || typeof response.data.csrfToken !== "string") {
    throw new Error("Could not initialize secure sign-in. Please try again.");
  }
  csrfToken = response.data.csrfToken;
  return csrfToken;
};

export const getCsrfHeaders = async (): Promise<Record<string, string>> => ({
  "X-CSRF-Token": await fetchCsrfToken(),
});

export const fetchCurrentUser = async (): Promise<AuthUser | null> => {
  try {
    const response = await authClient.get<unknown>("/auth/me");
    if (!isRecord(response.data)) {
      throw new Error("The authentication service returned an invalid response.");
    }
    return parseUser(response.data.user);
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      return null;
    }
    throw error;
  }
};

export const loginAdmin = async (
  email: string,
  password: string,
): Promise<AuthUser> => {
  const token = await fetchCsrfToken();
  const response = await authClient.post<unknown>(
    "/auth/login",
    { email, password },
    { headers: { "X-CSRF-Token": token } },
  );
  const parsed = parseLoginResponse(response.data);
  csrfToken = parsed.csrfToken;
  return parsed.user;
};

export const logoutAdmin = async (): Promise<void> => {
  const token = csrfToken ?? (await fetchCsrfToken());
  await authClient.post(
    "/auth/logout",
    {},
    { headers: { "X-CSRF-Token": token } },
  );
  csrfToken = null;
};

export const getAuthErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    const responseData: unknown = error.response?.data;
    if (
      isRecord(responseData) &&
      typeof responseData.message === "string" &&
      responseData.message.trim()
    ) {
      return responseData.message;
    }
    if (!error.response) {
      return "Could not connect to the server. Check your connection and retry.";
    }
  }
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
};
