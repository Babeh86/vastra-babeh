/**
 * A tiny table: in-memory rows, persisted to localStorage so a demo survives
 * a reload, and reset to its seed on demand ("Reset demo").
 *
 * Deliberately not a database. A prototype has to prove the screens and the
 * API contract, not storage — when the real backend arrives this file is
 * deleted together with every handler, and nothing in an app imports it.
 */
import type { Pagination } from "@ozwals/types";

const STORAGE_PREFIX = "ozp-mock:";
const VERSION_KEY = `${STORAGE_PREFIX}__seed-version`;
/**
 * Naikkan saat bentuk/isi seed berubah, supaya demo yang sudah tersimpan di browser ikut
 * diperbarui otomatis (tanpa harus menekan "Reset data demo").
 */
export const SEED_VERSION = "2026-10-29.3";
const registry = new Set<Collection<{ id: string }>>();

/** Versi seed berbeda → buang data demo lama (kunci `ozp-mock:*` saja; sesi login tidak tersentuh). */
function ensureSeedVersion() {
  try {
    if (localStorage.getItem(VERSION_KEY) === SEED_VERSION) return;
    for (let i = localStorage.length - 1; i >= 0; i -= 1) {
      const key = localStorage.key(i);
      if (key?.startsWith(STORAGE_PREFIX)) localStorage.removeItem(key);
    }
    localStorage.setItem(VERSION_KEY, SEED_VERSION);
  } catch {
    // Private mode / storage diblokir: seed tetap jalan di memori.
  }
}
ensureSeedVersion();

export interface ListOptions {
  page?: number;
  pageSize?: number;
  /** `field:asc,field2:desc`, as `serialiseSort` writes it. */
  sort?: string;
  /** Free-text search over `searchFields`. */
  search?: string;
  /** Exact-match filters, field → value. */
  filter?: Record<string, string>;
}

export interface ListResult<T> {
  rows: T[];
  /** Present only when the caller asked for a page. */
  pagination?: Pagination;
}

export interface Collection<T extends { id: string }> {
  readonly name: string;
  all(): T[];
  find(id: string): T | undefined;
  where(predicate: (row: T) => boolean): T[];
  list(options?: ListOptions): ListResult<T>;
  insert(row: Omit<T, "id"> & { id?: string }): T;
  update(id: string, patch: Partial<T>): T | undefined;
  remove(id: string): boolean;
  reset(): void;
}

function load<T>(key: string): T[] | undefined {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + key);
    return raw ? (JSON.parse(raw) as T[]) : undefined;
  } catch {
    return undefined;
  }
}

function save<T>(key: string, rows: T[]) {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(rows));
  } catch {
    // Private mode / full quota: the demo still works, it just forgets on reload.
  }
}

function compare(a: unknown, b: unknown): number {
  if (a == null && b == null) return 0;
  if (a == null) return -1;
  if (b == null) return 1;
  // Decimals travel as strings; compare them as numbers for ordering only.
  const na = typeof a === "string" ? Number(a) : NaN;
  const nb = typeof b === "string" ? Number(b) : NaN;
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (!Number.isNaN(na) && !Number.isNaN(nb) && a !== "" && b !== "") return na - nb;
  return String(a).localeCompare(String(b), "id");
}

let counter = 0;
export function newId(prefix = "id"): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}${counter.toString(36)}`;
}

export function createCollection<T extends { id: string }>(
  name: string,
  seed: () => T[],
  opts: { searchFields?: (keyof T)[]; idPrefix?: string } = {},
): Collection<T> {
  let rows: T[] = load<T>(name) ?? seed();
  const persist = () => save(name, rows);
  persist();

  const collection: Collection<T> = {
    name,
    all: () => rows,
    find: (id) => rows.find((r) => r.id === id),
    where: (predicate) => rows.filter(predicate),
    list(options = {}) {
      let result = [...rows];
      const { search, filter, sort, page, pageSize } = options;

      if (search && opts.searchFields?.length) {
        const q = search.toLowerCase();
        result = result.filter((row) =>
          opts.searchFields!.some((f) => String(row[f] ?? "").toLowerCase().includes(q)),
        );
      }
      if (filter) {
        for (const [field, value] of Object.entries(filter)) {
          if (value === "") continue;
          result = result.filter((row) => String((row as Record<string, unknown>)[field]) === value);
        }
      }
      if (sort) {
        const specs = sort.split(",").map((s) => {
          const [field, dir] = s.split(":");
          return { field: field!, desc: dir === "desc" };
        });
        result.sort((a, b) => {
          for (const { field, desc } of specs) {
            const c = compare((a as Record<string, unknown>)[field], (b as Record<string, unknown>)[field]);
            if (c !== 0) return desc ? -c : c;
          }
          return 0;
        });
      }
      if (page === undefined) return { rows: result };

      const size = pageSize ?? 20;
      const total = result.length;
      return {
        rows: result.slice((page - 1) * size, page * size),
        pagination: { page, pageSize: size, total, totalPages: Math.max(1, Math.ceil(total / size)) },
      };
    },
    insert(row) {
      const full = { ...row, id: row.id ?? newId(opts.idPrefix ?? name) } as T;
      rows = [full, ...rows];
      persist();
      return full;
    },
    update(id, patch) {
      const index = rows.findIndex((r) => r.id === id);
      if (index < 0) return undefined;
      const next = { ...rows[index]!, ...patch, id };
      rows = rows.map((r, i) => (i === index ? next : r));
      persist();
      return next;
    },
    remove(id) {
      const before = rows.length;
      rows = rows.filter((r) => r.id !== id);
      persist();
      return rows.length < before;
    },
    reset() {
      rows = seed();
      persist();
    },
  };

  registry.add(collection as unknown as Collection<{ id: string }>);
  return collection;
}

/** Restore every collection to its seed — behind the "Reset demo" button. */
export function resetAllCollections() {
  registry.forEach((c) => c.reset());
}
