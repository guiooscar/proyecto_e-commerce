import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  getAccessToken,
  getRefreshToken,
  refreshAccessToken,
  setSessionExpiredHandler,
} from "../services/api";
import {
  clearLocalSession,
  fetchCurrentUser,
  hasAdminAccess,
  loginUser,
  registerUser,
} from "../services/auth.service";
import type { AuthUser, LoginCredentials, RegisterPayload } from "../types/auth.types";

export interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isLoading: boolean;
  login: (credentials: LoginCredentials) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  logout: () => void;
  refreshProfile: () => Promise<AuthUser | null>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const PRIVATE_QUERY_ROOTS = new Set(["auth", "account", "orders", "payments", "cart", "admin"]);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const clearPrivateQueries = useCallback(() => {
    queryClient.removeQueries({
      predicate: (query) => {
        const root = query.queryKey[0];
        return typeof root === "string" && PRIVATE_QUERY_ROOTS.has(root);
      },
    });
  }, [queryClient]);

  const handleForceLogout = useCallback(() => {
    clearLocalSession();
    setUser(null);
    clearPrivateQueries();
  }, [clearPrivateQueries]);

  useEffect(() => {
    setSessionExpiredHandler(handleForceLogout);
    return () => setSessionExpiredHandler(null);
  }, [handleForceLogout]);

  useEffect(() => {
    let active = true;

    async function bootstrapSession() {
      try {
        let access = getAccessToken();
        if (!access && getRefreshToken()) {
          access = await refreshAccessToken();
        }
        if (access) {
          const currentUser = await fetchCurrentUser();
          if (active) {
            setUser(currentUser);
          }
        }
      } catch {
        clearLocalSession();
        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void bootstrapSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async (credentials: LoginCredentials): Promise<AuthUser> => {
      await loginUser(credentials);
      const currentUser = await fetchCurrentUser();
      setUser(currentUser);
      clearPrivateQueries();
      return currentUser;
    },
    [clearPrivateQueries],
  );

  const register = useCallback(async (payload: RegisterPayload): Promise<AuthUser> => {
    // POST /api/auth/register/ crea la cuenta pero no retorna tokens JWT.
    return registerUser(payload);
  }, []);

  const logout = useCallback(() => {
    clearLocalSession();
    setUser(null);
    clearPrivateQueries();
  }, [clearPrivateQueries]);

  const refreshProfile = useCallback(async (): Promise<AuthUser | null> => {
    if (!getAccessToken() && !getRefreshToken()) {
      return null;
    }
    const currentUser = await fetchCurrentUser();
    setUser(currentUser);
    return currentUser;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isAdmin: hasAdminAccess(user),
      isLoading,
      login,
      register,
      logout,
      refreshProfile,
    }),
    [user, isLoading, login, register, logout, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
