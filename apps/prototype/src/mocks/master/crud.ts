/**
 * Lima handler CRUD standar untuk satu koleksi master, supaya tiap objek master
 * hanya menulis seed + validasi + aturan khususnya. Bentuk respons identik dengan
 * contoh `customers` lama (envelope, 422 fieldErrors, 409 conflict, 404).
 */
import {
  conflict,
  created,
  http,
  invalid,
  noContent,
  notFound,
  ok,
  readListQuery,
  requireAuth,
  say,
  type Collection,
  type DemoUser,
  type Say,
} from "@ozwals/mock-server";

export type FieldErrors = Record<string, string[]>;

/**
 * Registry "in use": modul pemakai (penjualan, pembelian, …) mendaftarkan pemeriksaannya di sini,
 * supaya master yang sudah dipakai dokumen hanya bisa dinonaktifkan, bukan dihapus (PRD §4.1).
 * Pemakai memanggil `registerInUse` sekali saat modulnya dimuat; master tidak perlu mengimpor mereka
 * (menghindari impor melingkar).
 */
export type InUseCheck = (url: string, id: string, s: Say) => { code: string; message: string } | null;
const inUseChecks = new Set<InUseCheck>();
export function registerInUse(check: InUseCheck): void {
  inUseChecks.add(check);
}
function checkInUse(url: string, id: string, s: Say) {
  for (const check of inUseChecks) {
    const hit = check(url, id, s);
    if (hit) return hit;
  }
  return null;
}

export type CrudOptions<Row extends { id: string; createdAt?: string }> = {
  url: string;
  collection: Collection<Row>;
  permission: { read: string; write: string };
  /** Pesan 404 (id, en). */
  notFoundMessage: [string, string];
  /** Kembalikan fieldErrors; kosong = valid. `selfId` terisi saat update. */
  validate: (s: Say, body: Partial<Row>, selfId: string | undefined, user: DemoUser) => FieldErrors;
  /** Alasan 409 saat hapus, atau null bila boleh. */
  blockDelete?: (row: Row, s: Say) => { code: string; message: string } | null;
  /** Hook setelah perubahan tersimpan (mis. sinkron akun login). */
  afterChange?: () => void;
  /** Rapikan body sebelum disimpan; `selfId` terisi saat update. */
  normalize?: (body: Partial<Row>, selfId?: string) => Partial<Row>;
  /** Bentuk baris yang dikirim ke client (mis. buang password). */
  present?: (row: Row) => unknown;
};

/** Validasi kode unik — dipakai hampir semua master. */
export function uniqueCode<Row extends { id: string; code: string }>(
  rows: Collection<Row>,
  s: Say,
  code: string | undefined,
  selfId?: string,
  errors: FieldErrors = {},
): FieldErrors {
  if (!code?.trim()) errors.code = [s("Kode wajib diisi.", "Code is required.")];
  else if (rows.all().some((r) => r.code.toLowerCase() === code.toLowerCase() && r.id !== selfId)) {
    errors.code = [s(`Kode ${code} sudah dipakai.`, `Code ${code} is already in use.`)];
  }
  return errors;
}

export function required(s: Say, errors: FieldErrors, field: string, value: unknown): FieldErrors {
  if (value === undefined || value === null || String(value).trim() === "") {
    errors[field] = [s("Wajib diisi.", "Required.")];
  }
  return errors;
}

export function decimalField(s: Say, errors: FieldErrors, field: string, value: unknown, { optional = false } = {}): FieldErrors {
  if (optional && (value === undefined || value === "")) return errors;
  if (typeof value !== "string" || !/^\d+(\.\d+)?$/.test(value)) {
    errors[field] = [s("Harus berupa angka desimal (string).", "Must be a decimal number (string).")];
  }
  return errors;
}

export function emailField(s: Say, errors: FieldErrors, field: string, value: unknown): FieldErrors {
  if (value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value))) {
    errors[field] = [s("Email tidak valid.", "Invalid email.")];
  }
  return errors;
}

export function crudHandlers<Row extends { id: string; createdAt?: string }>(o: CrudOptions<Row>) {
  const nf = (s: Say) => notFound(s(...o.notFoundMessage));
  const norm = o.normalize ?? ((b: Partial<Row>) => b);
  const out = (row: Row) => (o.present ? o.present(row) : row);
  return [
    http.get(o.url, ({ request }) => {
      const guard = requireAuth(request, o.permission.read);
      if (guard.response) return guard.response;
      const { rows, pagination } = o.collection.list(readListQuery(request));
      return ok(rows.map(out), { pagination });
    }),

    http.get(`${o.url}/:id`, ({ request, params }) => {
      const guard = requireAuth(request, o.permission.read);
      if (guard.response) return guard.response;
      const row = o.collection.find(String(params.id));
      return row ? ok(out(row)) : nf(say(request));
    }),

    http.post(o.url, async ({ request }) => {
      const s = say(request);
      const guard = requireAuth(request, o.permission.write);
      if (guard.response) return guard.response;
      const body = norm((await request.json()) as Partial<Row>);
      const errors = o.validate(s, body, undefined, guard.user);
      if (Object.keys(errors).length) return invalid(errors);
      const row = o.collection.insert({ ...(body as Row), createdAt: new Date().toISOString() });
      o.afterChange?.();
      return created(out(row));
    }),

    http.put(`${o.url}/:id`, async ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, o.permission.write);
      if (guard.response) return guard.response;
      const id = String(params.id);
      if (!o.collection.find(id)) return nf(s);
      const body = norm((await request.json()) as Partial<Row>, id);
      const errors = o.validate(s, body, id, guard.user);
      if (Object.keys(errors).length) return invalid(errors);
      const row = o.collection.update(id, body)!;
      o.afterChange?.();
      return ok(out(row));
    }),

    http.delete(`${o.url}/:id`, ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, o.permission.write);
      if (guard.response) return guard.response;
      const row = o.collection.find(String(params.id));
      if (!row) return nf(s);
      const block = o.blockDelete?.(row, s) ?? checkInUse(o.url, row.id, s);
      if (block) return conflict(block.code, block.message);
      o.collection.remove(row.id);
      o.afterChange?.();
      return noContent();
    }),
  ];
}
