import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";
import type { ApiError } from "../types/api.types";

const API_BASE_URL = import.meta.env.VITE_API_URL || "/api";

type TokenProvider = () => string | null;
type UnauthorizedHandler = () => void;

let authTokenProvider: TokenProvider | null = null;
let unauthorizedHandler: UnauthorizedHandler | null = null;

/**
 * Permite registrar un proveedor de token JWT en memoria en fases posteriores
 * sin acoplar el cliente HTTP a un almacenamiento definitivo todavía.
 */
export function setAuthTokenProvider(provider: TokenProvider | null): void {
  authTokenProvider = provider;
}

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = authTokenProvider?.();
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function normalizeApiError(error: AxiosError): ApiError {
  const status = error.response?.status ?? 0;
  const data = error.response?.data;

  if (status === 401) {
    unauthorizedHandler?.();
  }

  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (typeof record.detail === "string") {
      return { status, message: record.detail, details: record };
    }
    const firstKey = Object.keys(record)[0];
    const firstVal = firstKey ? record[firstKey] : null;
    if (Array.isArray(firstVal) && typeof firstVal[0] === "string") {
      return { status, message: `${firstKey}: ${firstVal[0]}`, details: record };
    }
    return { status, message: "Error en la solicitud al servidor.", details: record };
  }

  if (error.code === "ECONNABORTED") {
    return { status: 0, message: "La solicitud excedió el tiempo de espera." };
  }

  return {
    status,
    message:
      status === 0 || status >= 500
        ? "No fue posible conectar con la tienda en este momento. Intenta nuevamente en unos segundos."
        : "No se pudo completar la solicitud.",
  };
}

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => Promise.reject(normalizeApiError(error)),
);
