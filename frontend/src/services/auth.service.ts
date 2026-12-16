import { apiClient, clearAuthTokens, setAccessToken, setRefreshToken } from "./api";
import { clearStoredCartId, getStoredCartId } from "../utils/cartStorage";
import type {
  AuthUser,
  LoginCredentials,
  RegisterPayload,
  TokenPairResponse,
} from "../types/auth.types";

const ADMIN_GROUPS = new Set(["Admin", "CatalogManager", "OrderManager"]);

export function hasAdminAccess(user: AuthUser | null): boolean {
  if (!user) {
    return false;
  }
  return (
    user.groups.some((group) => ADMIN_GROUPS.has(group)) ||
    user.permissions.length > 0
  );
}

export async function registerUser(payload: RegisterPayload): Promise<AuthUser> {
  const cartId = getStoredCartId();
  const headers = cartId ? { "X-Cart-ID": cartId } : undefined;
  const { data } = await apiClient.post<AuthUser>("/auth/register/", payload, { headers });
  if (cartId) {
    clearStoredCartId();
  }
  return data;
}

export async function loginUser(credentials: LoginCredentials): Promise<TokenPairResponse> {
  const cartId = getStoredCartId();
  const headers = cartId ? { "X-Cart-ID": cartId } : undefined;
  const { data } = await apiClient.post<TokenPairResponse>("/auth/login/", credentials, {
    headers,
  });
  setAccessToken(data.access);
  setRefreshToken(data.refresh);
  if (cartId) {
    clearStoredCartId();
  }
  return data;
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const { data } = await apiClient.get<AuthUser>("/auth/me/");
  return data;
}

export function clearLocalSession(): void {
  clearAuthTokens();
}
