import { getAccessToken, refreshSession, clearTokens } from "./token-manager";

export interface ApiClientOptions {
  baseUrl?: string;
  defaultHeaders?: Record<string, string>;
  /** Skip attaching Authorization / triggering refresh (e.g. login itself). */
  skipAuth?: boolean;
}

/** Backend error envelope: `{ error: { code, message, fieldErrors?, requestId, status } }`. */
export interface ApiErrorShape {
  code: string;
  message: string;
  fieldErrors?: Record<string, string[]>;
  requestId: string;
  status: number;
}

export class ApiError extends Error {
  code: string;
  status: number;
  fieldErrors?: Record<string, string[]>;
  requestId?: string;
  body: unknown;

  constructor(shape: Partial<ApiErrorShape> & { status: number }, body?: unknown) {
    super(shape.message ?? "Request failed");
    this.name = "ApiError";
    this.code = shape.code ?? "unknown_error";
    this.status = shape.status;
    this.fieldErrors = shape.fieldErrors;
    this.requestId = shape.requestId;
    this.body = body;
  }
}

/**
 * `retry` for `@tanstack/react-query`'s `defaultOptions.queries` (or a single
 * query's own options).
 *
 * A plain `new QueryClient()` retries every failed query 3 times with
 * exponential backoff — including a 403/404/409/422, which are the server's
 * answer, not a hiccup to paper over. A detail page reached via a direct URL
 * outside the viewer's scope (a Sales Order from another branch, say) throws
 * an `ApiError` on the very first attempt; without this, `isPending` stays
 * true through ~7s of pointless retries before `isError` finally flips and
 * `ErrorState` can render, which reads as the page being stuck loading.
 *
 * Not an `ApiClient` method: it never touches a request, so it stays a query
 * option apps opt into — `retry: shouldRetryApiRequest` on `new QueryClient()`
 * or on an individual `useQuery`. Kept here, next to `ApiError`, so the one
 * place that knows the shape of a terminal answer is the one place deciding
 * whether it is worth retrying.
 */
export function shouldRetryApiRequest(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError) {
    // 401 is already retried once, transparently, inside `ApiClient.request`
    // (refresh then replay). If an `ApiError` reaches react-query at all, the
    // server has already given its final word — retrying it changes nothing.
    return false;
  }
  // Not an ApiError: a network failure or something thrown before a response
  // came back. Those can be transient, so keep retrying a couple of times.
  return failureCount < 2;
}

export interface ApiPagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

interface DataEnvelope<T> {
  data: T;
  meta?: { requestId?: string; pagination?: ApiPagination };
}

interface ErrorEnvelope {
  error: ApiErrorShape;
}

/**
 * Called once, from `@ozwals/auth`, so the client knows how to clear a
 * session when refresh ultimately fails. Kept decoupled (a plain callback)
 * rather than an import, since `packages/api-client` must not depend on
 * `packages/auth`.
 */
export type OnSessionExpired = () => void;

let onSessionExpired: OnSessionExpired | null = null;
export function setOnSessionExpired(cb: OnSessionExpired | null): void {
  onSessionExpired = cb;
}

export class ApiClient {
  private baseUrl: string;
  private defaultHeaders: Record<string, string>;

  constructor(options: ApiClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "";
    this.defaultHeaders = options.defaultHeaders ?? {
      "Content-Type": "application/json",
    };
  }

  private buildHeaders(init: RequestInit, skipAuth?: boolean): Record<string, string> {
    const headers: Record<string, string> = {
      ...this.defaultHeaders,
      ...(init.headers as Record<string, string> | undefined),
    };
    if (!skipAuth) {
      const token = getAccessToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }
    return headers;
  }

  private async rawRequest(path: string, init: RequestInit, skipAuth?: boolean): Promise<Response> {
    return fetch(`${this.baseUrl}${path}`, {
      ...init,
      credentials: "include",
      headers: this.buildHeaders(init, skipAuth),
    });
  }

  private async parseError(response: Response): Promise<ApiError> {
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      body = undefined;
    }
    const envelope = body as Partial<ErrorEnvelope> | undefined;
    if (envelope?.error) {
      return new ApiError(envelope.error, body);
    }
    return new ApiError(
      {
        status: response.status,
        message: response.statusText,
        code: "unknown_error",
        requestId: "",
      },
      body,
    );
  }

  private async request<T>(path: string, init: RequestInit = {}, skipAuth = false): Promise<T> {
    const envelope = await this.requestEnvelope<T>(path, init, skipAuth);
    return envelope?.data as T;
  }

  private async requestEnvelope<T>(
    path: string,
    init: RequestInit = {},
    skipAuth = false,
  ): Promise<DataEnvelope<T> | undefined> {
    let response = await this.rawRequest(path, init, skipAuth);

    if (response.status === 401 && !skipAuth) {
      const outcome = await refreshSession({ baseUrl: this.baseUrl });
      if (outcome === "renewed") {
        response = await this.rawRequest(path, init, skipAuth);
      } else if (outcome === "rejected") {
        clearTokens();
        onSessionExpired?.();
        throw await this.parseError(response);
      }
      // "unreachable": fall through and surface the original 401 — the
      // session is not torn down, a later request may succeed once the
      // network recovers.
    }

    if (!response.ok) {
      throw await this.parseError(response);
    }

    if (response.status === 204) {
      return undefined;
    }

    return (await response.json()) as DataEnvelope<T>;
  }

  get<T>(path: string, init?: RequestInit): Promise<T> {
    return this.request<T>(path, { ...init, method: "GET" });
  }

  /**
   * GET that keeps `meta` — for a paged list, where `meta.pagination` is the
   * half of the answer `get` throws away.
   */
  async getEnvelope<T>(
    path: string,
    init?: RequestInit,
  ): Promise<{ data: T; meta: { requestId?: string; pagination?: ApiPagination } }> {
    const envelope = await this.requestEnvelope<T>(path, { ...init, method: "GET" });
    return { data: envelope?.data as T, meta: (envelope?.meta ?? {}) as { pagination?: ApiPagination } };
  }

  post<T>(path: string, data?: unknown, init?: RequestInit): Promise<T> {
    return this.request<T>(path, {
      ...init,
      method: "POST",
      body: data !== undefined ? JSON.stringify(data) : undefined,
    });
  }

  put<T>(path: string, data?: unknown, init?: RequestInit): Promise<T> {
    return this.request<T>(path, {
      ...init,
      method: "PUT",
      body: data !== undefined ? JSON.stringify(data) : undefined,
    });
  }

  patch<T>(path: string, data?: unknown, init?: RequestInit): Promise<T> {
    return this.request<T>(path, {
      ...init,
      method: "PATCH",
      body: data !== undefined ? JSON.stringify(data) : undefined,
    });
  }

  delete<T>(path: string, init?: RequestInit): Promise<T> {
    return this.request<T>(path, { ...init, method: "DELETE" });
  }

  /** Requests that must not attach a (possibly stale) access token or trigger a refresh loop, e.g. login. */
  postPublic<T>(path: string, data?: unknown, init?: RequestInit): Promise<T> {
    return this.request<T>(
      path,
      { ...init, method: "POST", body: data !== undefined ? JSON.stringify(data) : undefined },
      true,
    );
  }

  /**
   * Just the auth header — no `Content-Type`. Used by the binary paths
   * (`upload`, `getBlob`) where the browser must set the multipart boundary
   * itself and where forcing `application/json` would be wrong.
   */
  private authHeaders(): Record<string, string> {
    const headers: Record<string, string> = {};
    const token = getAccessToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  }

  /**
   * POST a `FormData` body (multipart upload). The `Content-Type` (with its
   * boundary) is left for the browser to set. Same 401→refresh→retry and
   * `{data}` unwrap as the JSON methods.
   */
  async upload<T>(path: string, formData: FormData): Promise<T> {
    const send = (): Promise<Response> =>
      fetch(`${this.baseUrl}${path}`, {
        method: "POST",
        credentials: "include",
        body: formData,
        headers: this.authHeaders(),
      });

    let response = await send();
    if (response.status === 401) {
      const outcome = await refreshSession({ baseUrl: this.baseUrl });
      if (outcome === "renewed") {
        response = await send();
      } else if (outcome === "rejected") {
        clearTokens();
        onSessionExpired?.();
        throw await this.parseError(response);
      }
    }

    if (!response.ok) {
      throw await this.parseError(response);
    }
    if (response.status === 204) {
      return undefined as T;
    }
    const envelope = (await response.json()) as DataEnvelope<T>;
    return envelope.data;
  }

  /**
   * GET raw bytes (e.g. attachment content that requires the Bearer header, so
   * a plain `<img src>` cannot fetch it). No envelope: the body IS the file.
   */
  async getBlob(path: string): Promise<Blob> {
    const send = (): Promise<Response> =>
      fetch(`${this.baseUrl}${path}`, {
        method: "GET",
        credentials: "include",
        headers: this.authHeaders(),
      });

    let response = await send();
    if (response.status === 401) {
      const outcome = await refreshSession({ baseUrl: this.baseUrl });
      if (outcome === "renewed") {
        response = await send();
      } else if (outcome === "rejected") {
        clearTokens();
        onSessionExpired?.();
        throw await this.parseError(response);
      }
    }

    if (!response.ok) {
      throw await this.parseError(response);
    }
    return response.blob();
  }
}
