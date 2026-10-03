// Access tokens live only in memory. Refresh tokens are intentionally absent
// from JavaScript: the backend owns them in an HttpOnly, SameSite cookie.
export type RefreshOutcome = "renewed" | "rejected" | "unreachable";

export interface TokenPair {
  accessToken: string;
}

let accessToken: string | null = null;
let refreshPromise: Promise<RefreshOutcome> | null = null;

// JavaScript cannot inspect an HttpOnly cookie. This is only a request hint,
// not proof of authentication: a fresh page tries one silent refresh, while
// an explicit logout/rejected refresh suppresses pointless retries in-tab.
let sessionMayExist = true;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setTokens(pair: TokenPair): void {
  accessToken = pair.accessToken;
  sessionMayExist = true;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function clearTokens(): void {
  accessToken = null;
  sessionMayExist = false;
}

export function hasSession(): boolean {
  return accessToken !== null || sessionMayExist;
}

export interface RefreshDeps {
  baseUrl: string;
}

/**
 * Rotate the HttpOnly refresh cookie and receive a new in-memory access token.
 * Concurrent callers share one request so reuse detection cannot mistake the
 * browser's own parallel requests for a stolen refresh token.
 */
export function refreshSession({ baseUrl }: RefreshDeps): Promise<RefreshOutcome> {
  if (refreshPromise) {
    return refreshPromise;
  }
  if (!sessionMayExist) {
    return Promise.resolve("rejected");
  }

  refreshPromise = (async (): Promise<RefreshOutcome> => {
    try {
      const response = await fetch(`${baseUrl}/auth/refresh`, {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        clearTokens();
        return "rejected";
      }

      const body = (await response.json()) as { data?: { accessToken?: string } };
      const token = body.data?.accessToken;
      if (!token) {
        clearTokens();
        return "rejected";
      }

      setTokens({ accessToken: token });
      return "renewed";
    } catch {
      // A network failure says nothing about cookie validity. Keep the hint so
      // the browser may retry once connectivity returns.
      accessToken = null;
      return "unreachable";
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}
