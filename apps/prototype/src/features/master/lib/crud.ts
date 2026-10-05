/**
 * Client + hook TanStack Query standar untuk satu objek master:
 *   GET  {base}?q=&status=&page=&pageSize=&sort=  → T[] (+ meta.pagination bila page dikirim)
 *   GET  {base}/{id} · POST {base} · PUT {base}/{id} · DELETE {base}/{id}
 * Tiap objek memanggil `crudApi()` + `crudQueries()` dan hanya menulis tipe + mapper.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ListQuery } from "@ozwals/types";
import { client, getPage, type Page } from "@/core/api";

export type MasterQuery = ListQuery & { q?: string };

export type CrudApi<T, Body> = {
  list: (query?: MasterQuery) => Promise<Page<T>>;
  get: (id: string) => Promise<T>;
  create: (body: Body) => Promise<T>;
  update: (id: string, body: Body) => Promise<T>;
  remove: (id: string) => Promise<void>;
};

export function crudApi<Raw, T, Body>(base: string, map: (raw: Raw) => T): CrudApi<T, Body> {
  return {
    list: (query = {}) => getPage(base, query, map),
    get: async (id) => map(await client.get<Raw>(`${base}/${id}`)),
    create: async (body) => map(await client.post<Raw>(base, body)),
    update: async (id, body) => map(await client.put<Raw>(`${base}/${id}`, body)),
    remove: (id) => client.delete<void>(`${base}/${id}`),
  };
}

export function crudQueries<T, Body>(key: string, api: CrudApi<T, Body>) {
  const keys = { all: [key] as const, list: (q: MasterQuery) => [key, "list", q] as const };
  return {
    keys,
    useList: (query: MasterQuery = {}) =>
      useQuery({ queryKey: keys.list(query), queryFn: () => api.list(query), placeholderData: keepPreviousData }),
    /** Semua baris aktif tanpa paging — untuk dropdown rujukan. */
    useLookup: () =>
      useQuery({ queryKey: keys.list({ sort: [{ field: "name", direction: "asc" }] }), queryFn: () => api.list({ sort: [{ field: "name", direction: "asc" }] }), staleTime: 60_000 }),
    useSave: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: ({ id, body }: { id?: string; body: Body }) => (id ? api.update(id, body) : api.create(body)),
        onSuccess: () => qc.invalidateQueries({ queryKey: keys.all }),
      });
    },
    useDelete: () => {
      const qc = useQueryClient();
      return useMutation({ mutationFn: api.remove, onSuccess: () => qc.invalidateQueries({ queryKey: keys.all }) });
    },
  };
}

export type ActiveStatus = "aktif" | "nonaktif";
export const STATUS_OPTIONS: ActiveStatus[] = ["aktif", "nonaktif"];
