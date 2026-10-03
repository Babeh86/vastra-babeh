/**
 * Satu-satunya ApiClient app ini. Tiap `features/<modul>/<modul>.api.ts` memakai `client` dari sini,
 * dan tidak ada yang tahu apakah yang menjawab mock-server atau backend.
 */
import { ApiClient } from "@ozwals/api-client";
import { serialiseSort, type ListQuery, type Pagination } from "@ozwals/types";
import { appConfig } from "./config";
import { activeIntlLocale, i18next } from "./i18n";

function absoluteBase(base: string): string {
  if (/^https?:\/\//i.test(base)) return base;
  return `${window.location.origin}${base.startsWith("/") ? "" : "/"}${base}`;
}

// The same object is read on every request, so updating it switches the
// language the server answers messages in (backend & mock honour Accept-Language).
export const apiHeaders: Record<string, string> = { "Content-Type": "application/json", "Accept-Language": activeIntlLocale() };
i18next.on("languageChanged", () => {
  apiHeaders["Accept-Language"] = activeIntlLocale();
});

export const client = new ApiClient({ baseUrl: absoluteBase(appConfig.apiBaseUrl), defaultHeaders: apiHeaders });

export interface Page<T> {
  rows: T[];
  pagination?: Pagination;
}

/** `ListQuery` (+ pencarian bebas `q`) → query string, sesuai `@ozwals/types/list.ts`. */
export function toQueryString(query: ListQuery & { q?: string } = {}): string {
  const params = new URLSearchParams();
  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  if (query.sort?.length) params.set("sort", serialiseSort(query.sort));
  if (query.q) params.set("q", query.q);
  for (const [field, value] of Object.entries(query.filter ?? {})) {
    if (value !== "") params.set(field, value);
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

/** GET list yang tetap membawa `meta.pagination`. */
export async function getPage<Raw, T>(
  path: string,
  query: ListQuery & { q?: string },
  map: (raw: Raw) => T,
): Promise<Page<T>> {
  const { data, meta } = await client.getEnvelope<Raw[]>(`${path}${toQueryString(query)}`);
  return { rows: (data ?? []).map(map), pagination: meta.pagination as Pagination | undefined };
}
