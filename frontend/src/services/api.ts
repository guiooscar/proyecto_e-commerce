import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";
import type { ApiError } from "../types/api.types";
import type { RefreshTokenResponse } from "../types/auth.types";

const API_BASE_URL = import.meta.env.VITE_API_URL || "/api";
const REFRESH_STORAGE_KEY = "atelier_refresh_token";

// Access token almacenado exclusivamente en memoria (no en localStorage).
let inMemoryAccessToken: string | null = null;
let sessionExpiredHandler: (() => void) | null = null;
let refreshPromise: Promise<string | null> | null = null;

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  skipAuthRefresh?: boolean;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getRefreshToken(): string | null {
  try {
    return window.sessionStorage.getItem(REFRESH_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setRefreshToken(token: string | null): void {
  try {
    if (token) {
      window.sessionStorage.setItem(REFRESH_STORAGE_KEY, token);
    } else {
      window.sessionStorage.removeItem(REFRESH_STORAGE_KEY);
    }
  } catch {
    // Ignorar si sessionStorage no está disponible
  }
}

export function clearAuthTokens(): void {
  inMemoryAccessToken = null;
  setRefreshToken(null);
}

export function setSessionExpiredHandler(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

export async function refreshAccessToken(): Promise<string | null> {
  const refresh = getRefreshToken();
  if (!refresh) {
    return null;
  }

  // Cola única: evita múltiples llamadas simultáneas a /auth/refresh/
  if (!refreshPromise) {
    refreshPromise = axios
      .post<RefreshTokenResponse>(
        `${API_BASE_URL}/auth/refresh/`,
        { refresh },
        {
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          timeout: 15000,
        },
      )
      .then((res) => {
        const nextAccess = res.data.access;
        setAccessToken(nextAccess);
        return nextAccess;
      })
      .catch(() => {
        clearAuthTokens();
        sessionExpiredHandler?.();
        return null;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (inMemoryAccessToken && config.headers && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  return config;
});

function normalizeApiError(error: AxiosError): ApiError {
  const status = error.response?.status ?? 0;
  const data = error.response?.data;

  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (typeof record.detail === "string") {
      return { status, message: record.detail, details: record };
    }
    const firstKey = Object.keys(record)[0];
    const firstVal = firstKey ? record[firstKey] : null;
    if (Array.isArray(firstVal) && typeof firstVal[0] === "string") {
      return { status, message: firstVal[0], details: record };
    }
    return { status, message: "No se pudo completar la solicitud.", details: record };
  }

  if (error.code === "ECONNABORTED") {
    return { status: 0, message: "La solicitud excedió el tiempo de espera." };
  }

  return {
    status,
    message:
      status === 0 || status >= 500
        ? "No fue posible conectar con la tienda en este momento. Intenta nuevamente."
        : "No se pudo completar la solicitud.",
  };
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    const status = error.response?.status ?? 0;

    const isAuthEndpoint =
      originalRequest?.url?.includes("/auth/login/") ||
      originalRequest?.url?.includes("/auth/register/") ||
      originalRequest?.url?.includes("/auth/refresh/");

    // Renovar únicamente ante 401 (nunca ante 403), una sola vez, evitando bucles
    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.skipAuthRefresh &&
      !isAuthEndpoint &&
      getRefreshToken()
    ) {
      originalRequest._retry = true;
      const newAccess = await refreshAccessToken();
      if (newAccess) {
        originalRequest.headers.Authorization = `Bearer ${newAccess}`;
        return apiClient(originalRequest);
      }
    }

    return Promise.reject(normalizeApiError(error));
  },
);
