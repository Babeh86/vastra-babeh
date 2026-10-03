import { createContext, useCallback, useMemo, useState, type ReactNode } from "react";
import { ApiClient, clearTokens, setTokens } from "@ozwals/api-client";
import { useSessionRestore, toAuthUser, type MeResponse } from "./useSessionRestore";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  roles: string[];
  /** `{domain}.{object}.{action}` permission codes from `GET /auth/me`. */
  permissions: string[];
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  /** True while the initial session (silent /auth/me on load) is being resolved. */
  isLoading: boolean;
  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => Promise<void>;
}

const mockUser: AuthUser = {
  id: "mock-user-1",
  name: "Jane Doe",
  email: "jane.doe@example.com",
  roles: ["admin"],
  permissions: ["*"],
};

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export interface AuthProviderProps {
  children: ReactNode;
  /**
   * Base URL of the real backend. Defaults to `VITE_API_BASE_URL` when
   * running under Vite; pass explicitly for non-Vite consumers/tests.
   */
  apiBaseUrl?: string;
  /**
   * When true (or `VITE_AUTH_MODE=mock`), skip all real backend calls and
   * behave exactly like the previous mock-only provider — for local dev
   * without a running backend.
   */
  mock?: boolean;
  /**
   * Headers sent with every auth request (read per request, so mutating the
   * object — e.g. `Accept-Language` on a language switch — takes effect).
   */
  headers?: Record<string, string>;
}

function readViteEnv(key: string): string | undefined {
  try {
    // Vite statically replaces `import.meta.env.X`; guarded for non-Vite
    // (e.g. plain Node/Vitest) consumers where `import.meta.env` is undefined.
    const env = (import.meta as unknown as { env?: Record<string, string> }).env;
    return env?.[key];
  } catch {
    return undefined;
  }
}

/**
 * Real auth provider backed by `@ozwals/api-client`'s `ApiClient` + the
 * in-memory access token / HttpOnly refresh-cookie manager. Falls back to the
 * pre-existing mock behavior when `mock` (or `VITE_AUTH_MODE=mock`) is set,
 * so local dev without a running backend keeps working.
 */
export function AuthProvider({ children, apiBaseUrl, mock, headers }: AuthProviderProps) {
  const isMock = mock ?? readViteEnv("VITE_AUTH_MODE") === "mock";
  const baseUrl = apiBaseUrl ?? readViteEnv("VITE_API_BASE_URL") ?? "/api/v1";

  const client = useMemo(() => new ApiClient({ baseUrl, defaultHeaders: headers }), [baseUrl, headers]);

  const [user, setUser] = useState<AuthUser | null>(isMock ? mockUser : null);
  const [isLoading, setIsLoading] = useState(!isMock);

  useSessionRestore(client, isMock, setUser, setIsLoading);

  const logout = useCallback(async () => {
    if (isMock) {
      setUser(null);
      return;
    }
    try {
      await client.postPublic("/auth/logout");
    } catch {
      // Best-effort — even if the network call fails, clear the local
      // session so the UI reflects "logged out" immediately.
    } finally {
      clearTokens();
      setUser(null);
    }
  }, [client, isMock]);

  const login = useCallback(
    async ({ email, password }: LoginCredentials) => {
      if (isMock) {
        setUser(mockUser);
        return;
      }
      const pair = await client.postPublic<{ accessToken: string }>("/auth/login", {
        email,
        password,
      });
      setTokens(pair);
      const me = await client.get<MeResponse>("/auth/me");
      setUser(toAuthUser(me));
    },
    [client, isMock],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: user !== null,
      isLoading,
      login,
      logout,
    }),
    [user, isLoading, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
