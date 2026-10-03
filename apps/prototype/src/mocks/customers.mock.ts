/**
 * Backend palsu untuk /master/customers — perilakunya mengikuti kontrak di
 * features/customers/customers.api.ts. Dibuang saat backend sudah ada.
 */
import { faker } from "@faker-js/faker/locale/id_ID";
import {
  conflict,
  created,
  createCollection,
  http,
  invalid,
  noContent,
  notFound,
  ok,
  readListQuery,
  requireAuth,
  say,
  type Say,
} from "@ozwals/mock-server";

type CustomerRow = {
  id: string;
  code: string;
  name: string;
  email?: string;
  phone?: string;
  city?: string;
  creditLimit: string;
  status: "aktif" | "nonaktif";
  createdAt: string;
};

function seed(): CustomerRow[] {
  faker.seed(42); // data sama tiap reset — demo bisa diulang persis
  return Array.from({ length: 37 }, (_, i) => {
    const company = faker.company.name();
    return {
      id: `cust-${i + 1}`,
      code: `CUST-${String(i + 1).padStart(3, "0")}`,
      name: company,
      email: faker.internet.email({ firstName: company.split(" ")[0] }).toLowerCase(),
      phone: faker.phone.number(),
      city: faker.location.city(),
      creditLimit: String(faker.number.int({ min: 5, max: 500 }) * 1_000_000),
      status: faker.helpers.weightedArrayElement([
        { value: "aktif" as const, weight: 4 },
        { value: "nonaktif" as const, weight: 1 },
      ]),
      createdAt: faker.date.past({ years: 2 }).toISOString(),
    };
  });
}

const customers = createCollection<CustomerRow>("customers", seed, {
  searchFields: ["code", "name", "email", "city"],
  idPrefix: "cust",
});

type Body = Partial<Omit<CustomerRow, "id" | "createdAt">>;

/** Validasi "server" — bentuk 422 yang sama dengan internal/platform/validator backend. */
function validate(s: Say, body: Body, selfId?: string) {
  const errors: Record<string, string[]> = {};
  if (!body.code?.trim()) errors.code = [s("Kode wajib diisi.", "Code is required.")];
  if (!body.name?.trim()) errors.name = [s("Nama wajib diisi.", "Name is required.")];
  if (body.creditLimit === undefined || !/^\d+(\.\d+)?$/.test(body.creditLimit)) {
    errors.creditLimit = [s("Harus berupa angka desimal (string).", "Must be a decimal number (string).")];
  }
  if (Object.keys(errors).length) return invalid(errors);
  if (customers.all().some((c) => c.code === body.code && c.id !== selfId)) {
    return invalid({ code: [s(`Kode ${body.code} sudah dipakai.`, `Code ${body.code} is already in use.`)] });
  }
  return null;
}

export function customerHandlers(base: string) {
  const url = `${base}/master/customers`;
  return [
    http.get(url, ({ request }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.customer.read");
      if (guard.response) return guard.response;
      const { rows, pagination } = customers.list(readListQuery(request));
      return ok(rows, { pagination });
    }),

    http.get(`${url}/:id`, ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.customer.read");
      if (guard.response) return guard.response;
      const row = customers.find(String(params.id));
      return row ? ok(row) : notFound(s("Pelanggan tidak ditemukan.", "Customer not found."));
    }),

    http.post(url, async ({ request }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.customer.write");
      if (guard.response) return guard.response;
      const body = (await request.json()) as Body;
      const error = validate(s, body);
      if (error) return error;
      return created(customers.insert({ ...(body as CustomerRow), createdAt: new Date().toISOString() }));
    }),

    http.put(`${url}/:id`, async ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.customer.write");
      if (guard.response) return guard.response;
      const id = String(params.id);
      if (!customers.find(id)) return notFound(s("Pelanggan tidak ditemukan.", "Customer not found."));
      const body = (await request.json()) as Body;
      const error = validate(s, body, id);
      if (error) return error;
      return ok(customers.update(id, body));
    }),

    http.delete(`${url}/:id`, ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "sales.customer.write");
      if (guard.response) return guard.response;
      const row = customers.find(String(params.id));
      if (!row) return notFound(s("Pelanggan tidak ditemukan.", "Customer not found."));
      // Contoh aturan bisnis yang ditolak server, bukan disembunyikan di UI.
      if (row.code === "CUST-001") {
        return conflict("customer_in_use", s("Pelanggan ini sudah dipakai di dokumen penjualan.", "This customer is already used in sales documents."));
      }
      customers.remove(row.id);
      return noContent();
    }),
  ];
}
