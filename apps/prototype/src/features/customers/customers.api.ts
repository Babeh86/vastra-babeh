/**
 * KONTRAK + CLIENT modul Pelanggan.
 *
 * Endpoint (envelope `@ozwals/types`):
 *   GET    /master/customers?q=&status=&page=&pageSize=&sort=   → Customer[]  (+ meta.pagination bila page dikirim)
 *   GET    /master/customers/{id}                               → Customer
 *   POST   /master/customers          CustomerBody              → 201 Customer | 422 fieldErrors | 409 duplicate_code
 *   PUT    /master/customers/{id}     CustomerBody              → Customer
 *   DELETE /master/customers/{id}                               → 204 | 409 customer_in_use
 *
 * Uang dikirim sebagai string desimal; `toDecimal` hanya dipanggil
 * di mapper di file ini.
 */
import { toDecimal, type Decimal, type ListQuery } from "@ozwals/types";
import { client, getPage, type Page } from "@/core/api";

export type CustomerStatus = "aktif" | "nonaktif";

type RawCustomer = {
  id: string;
  code: string;
  name: string;
  email?: string;
  phone?: string;
  city?: string;
  creditLimit: string;
  status: CustomerStatus;
  createdAt: string;
};

export type Customer = Omit<RawCustomer, "creditLimit"> & { creditLimit: Decimal };

export type CustomerBody = {
  code: string;
  name: string;
  email?: string;
  phone?: string;
  city?: string;
  creditLimit: string;
  status: CustomerStatus;
};

export type CustomerQuery = ListQuery & { q?: string };

const BASE = "/master/customers";

function mapCustomer(raw: RawCustomer): Customer {
  return { ...raw, creditLimit: toDecimal(raw.creditLimit) };
}

export function listCustomers(query: CustomerQuery = {}): Promise<Page<Customer>> {
  return getPage(BASE, query, mapCustomer);
}

export async function getCustomer(id: string): Promise<Customer> {
  return mapCustomer(await client.get<RawCustomer>(`${BASE}/${id}`));
}

export async function createCustomer(body: CustomerBody): Promise<Customer> {
  return mapCustomer(await client.post<RawCustomer>(BASE, body));
}

export async function updateCustomer(id: string, body: CustomerBody): Promise<Customer> {
  return mapCustomer(await client.put<RawCustomer>(`${BASE}/${id}`, body));
}

export function deleteCustomer(id: string): Promise<void> {
  return client.delete<void>(`${BASE}/${id}`);
}
