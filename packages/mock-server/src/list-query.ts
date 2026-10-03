/**
 * Reads a list request's query string into `ListOptions`.
 *
 * Mirrors both shapes in play:
 * - `@ozwals/types` `ListQuery`: `page`, `pageSize`, `sort=field:dir,...`,
 *   `filter[field]=value`;
 * - today's backend list endpoints: plain `?status=draft&customerId=...`.
 *   Any key that is not reserved is therefore read as an exact-match filter.
 */
import type { ListOptions } from "./collection";

const RESERVED = new Set(["page", "pageSize", "sort", "q", "search"]);

export function readListQuery(request: Request): ListOptions {
  const params = new URL(request.url).searchParams;
  const filter: Record<string, string> = {};

  params.forEach((value, key) => {
    const bracket = /^filter\[(.+)\]$/.exec(key);
    if (bracket) filter[bracket[1]!] = value;
    else if (!RESERVED.has(key)) filter[key] = value;
  });

  const page = params.get("page");
  const pageSize = params.get("pageSize");
  return {
    page: page ? Math.max(1, Number(page)) : undefined,
    pageSize: pageSize ? Math.max(1, Number(pageSize)) : undefined,
    sort: params.get("sort") ?? undefined,
    search: params.get("q") ?? params.get("search") ?? undefined,
    filter,
  };
}
