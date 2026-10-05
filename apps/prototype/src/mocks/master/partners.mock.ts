/** /master/customers dan /master/suppliers — mitra dengan bentuk yang hampir sama. */
import { faker } from "@faker-js/faker/locale/id_ID";
import { createCollection, type Say } from "@ozwals/mock-server";
import { crudHandlers, decimalField, emailField, required, uniqueCode, type FieldErrors } from "./crud";

type PartnerRow = {
  id: string;
  code: string;
  name: string;
  npwp?: string;
  address?: string;
  city?: string;
  phone?: string;
  email?: string;
  contactName?: string;
  paymentTermDays: number;
  status: "aktif" | "nonaktif";
  createdAt: string;
};
export type CustomerRow = PartnerRow & { creditLimit: string };
export type SupplierRow = PartnerRow & { leadTimeDays: number };

const npwp = () => `${faker.string.numeric(2)}.${faker.string.numeric(3)}.${faker.string.numeric(3)}.${faker.string.numeric(1)}-${faker.string.numeric(3)}.000`;

function partner(prefix: string, i: number): PartnerRow {
  const company = faker.company.name();
  return {
    id: `${prefix.toLowerCase()}-${i + 1}`,
    code: `${prefix}-${String(i + 1).padStart(3, "0")}`,
    name: company,
    npwp: npwp(),
    address: faker.location.streetAddress(),
    city: faker.helpers.arrayElement(["Jakarta", "Bekasi", "Tangerang", "Surabaya", "Sidoarjo", "Medan", "Semarang", "Bandung"]),
    phone: faker.phone.number(),
    email: faker.internet.email({ firstName: company.split(" ")[0] }).toLowerCase(),
    contactName: faker.person.fullName(),
    paymentTermDays: faker.helpers.arrayElement([0, 14, 30, 45, 60]),
    status: faker.helpers.weightedArrayElement([{ value: "aktif" as const, weight: 5 }, { value: "nonaktif" as const, weight: 1 }]),
    createdAt: faker.date.past({ years: 2 }).toISOString(),
  };
}

export const customers = createCollection<CustomerRow>(
  "master-customers",
  () => {
    faker.seed(42);
    return Array.from({ length: 30 }, (_, i) => ({ ...partner("CUST", i), creditLimit: String(faker.number.int({ min: 5, max: 500 }) * 1_000_000) }));
  },
  { searchFields: ["code", "name", "email", "city"], idPrefix: "cust" },
);

export const suppliers = createCollection<SupplierRow>(
  "master-suppliers",
  () => {
    faker.seed(43);
    return Array.from({ length: 20 }, (_, i) => ({ ...partner("SUP", i), leadTimeDays: faker.helpers.arrayElement([3, 7, 14, 21, 30]) }));
  },
  { searchFields: ["code", "name", "email", "city"], idPrefix: "sup" },
);

function validatePartner(s: Say, rows: typeof customers | typeof suppliers, body: Partial<PartnerRow>, selfId?: string): FieldErrors {
  const errors = uniqueCode(rows as typeof customers, s, body.code, selfId);
  required(s, errors, "name", body.name);
  emailField(s, errors, "email", body.email);
  if (body.paymentTermDays === undefined || body.paymentTermDays < 0) errors.paymentTermDays = [s("Termin tidak valid.", "Invalid payment term.")];
  return errors;
}

export function partnerHandlers(base: string) {
  return [
    ...crudHandlers<CustomerRow>({
      url: `${base}/master/customers`,
      collection: customers,
      permission: { read: "master.customer.read", write: "master.customer.write" },
      notFoundMessage: ["Pelanggan tidak ditemukan.", "Customer not found."],
      validate: (s, body, selfId) => decimalField(s, validatePartner(s, customers, body, selfId), "creditLimit", body.creditLimit),
      blockDelete: (row, s) =>
        row.code === "CUST-001" ? { code: "customer_in_use", message: s("Pelanggan ini sudah dipakai di dokumen penjualan.", "This customer is already used in sales documents.") } : null,
    }),
    ...crudHandlers<SupplierRow>({
      url: `${base}/master/suppliers`,
      collection: suppliers,
      permission: { read: "master.supplier.read", write: "master.supplier.write" },
      notFoundMessage: ["Supplier tidak ditemukan.", "Supplier not found."],
      validate: (s, body, selfId) => {
        const errors = validatePartner(s, suppliers, body, selfId);
        if (body.leadTimeDays === undefined || body.leadTimeDays < 0) errors.leadTimeDays = [s("Lead time tidak valid.", "Invalid lead time.")];
        return errors;
      },
    }),
  ];
}
