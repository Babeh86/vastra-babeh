import { useEffect } from "react";
import { clearTokens, hasSession, setOnSessionExpired, type ApiClient } from "@ozwals/api-client";
import type { AuthUser } from "./AuthContext";

interface MeResponse {
  id: number | string;
  email: string;
  name: string;
  permissions: string[];
}

function toAuthUser(me: MeResponse): AuthUser {
  return {
    id: String(me.id),
    name: me.name,
    email: me.email,
    roles: [],
    permissions: me.permissions,
  };
}

/**
 * On mount, silently exchanges the HttpOnly refresh cookie for a live session
 * (`GET /auth/me`) so a page reload doesn't force a fresh login. Also wires
 * `setOnSessionExpired` so an unrecoverable 401 anywhere in the app (via
 * `ApiClient`'s single-flight refresh) clears the user here too.
 */
export function useSessionRestore(
  client: ApiClient,
  isMock: boolean,
  setUser: (user: AuthUser | null) => void,
  setIsLoading: (loading: boolean) => void,
): void {
  useEffect(() => {
    if (isMock) {
      return;
    }
    setOnSessionExpired(() => setUser(null));
    return () => setOnSessionExpired(null);
  }, [isMock, setUser]);

  useEffect(() => {
    if (isMock) {
      return;
    }
    let cancelled = false;

    async function restoreSession() {
      if (!hasSession()) {
        setIsLoading(false);
        return;
      }
      try {
        const me = await client.get<MeResponse>("/auth/me");
        if (!cancelled) {
          setUser(toAuthUser(me));
        }
      } catch {
        if (!cancelled) {
          clearTokens();
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void restoreSession();
    return () => {
      cancelled = true;
    };
  }, [client, isMock, setUser, setIsLoading]);
}

export { toAuthUser };
export type { MeResponse };
