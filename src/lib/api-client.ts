import axios, { AxiosError, AxiosResponse } from "axios";

// Production builds must set VITE_API_URL (vite.config.ts fails the build otherwise).
const API_BASE_URL =
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5000/api" : "/api");

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

/**
 * Error thrown by apiClient for any failed request. `message` is the best
 * human-readable message from the server; `status` and `response` are kept so
 * callers can branch on 409/429/etc. (`err.response.data.message` still works).
 */
export class ApiError extends Error {
  status?: number;
  response?: AxiosResponse;
  data?: any;

  constructor(message: string, response?: AxiosResponse) {
    super(message);
    this.name = "ApiError";
    this.status = response?.status;
    this.response = response;
    this.data = response?.data;
  }
}

const STATUS_FALLBACK_MESSAGES: Record<number, string> = {
  400: "The request could not be processed.",
  403: "This request is not allowed.",
  404: "The requested resource was not found.",
  409: "This conflicts with an existing record.",
  413: "The upload or request is too large.",
  429: "Too many attempts. Please wait a few minutes and try again.",
};

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("randevu_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<any>) => {
    const response = error.response;
    const data = response?.data;

    let message = "";

    // Field-level validation errors
    if (data?.errors && Array.isArray(data.errors) && data.errors.length > 0) {
      const firstErr = data.errors[0];
      message = firstErr.path
        ? `${firstErr.path}: ${firstErr.message}`
        : firstErr.message;
    }

    if (!message) {
      message =
        (typeof data?.message === "string" && data.message) ||
        (typeof data?.error === "string" && data.error) ||
        (response?.status ? STATUS_FALLBACK_MESSAGES[response.status] : undefined) ||
        (!response ? "Network error. Check your connection and try again." : undefined) ||
        error.message ||
        "A network or server error occurred.";
    }

    // A suspended account is signed out everywhere; tell the app once so it can end the session.
    if (response?.status === 401 && data?.errors && typeof data.errors === "object" && (data.errors as { code?: string }).code === "ACCOUNT_SUSPENDED") {
      try {
        window.dispatchEvent(new CustomEvent("randevu:account-suspended", { detail: { message } }));
      } catch {
        /* non-browser */
      }
    }

    return Promise.reject(new ApiError(message, response));
  }
);

/** Reads the user-facing message from any thrown value. */
