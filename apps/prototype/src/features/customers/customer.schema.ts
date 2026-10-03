import { z } from "zod";
import type { Customer, CustomerBody } from "./customers.api";

export const customerSchema = z.object({
  code: z.string().min(1, "customers:errors.required").max(20),
  name: z.string().min(1, "customers:errors.required"),
  email: z.string().email("customers:errors.emailInvalid").or(z.literal("")),
  phone: z.string(),
  city: z.string(),
  creditLimit: z.string().regex(/^\d+(\.\d+)?$/, "customers:errors.numberInvalid"),
  status: z.enum(["aktif", "nonaktif"]),
});

export type CustomerValues = z.infer<typeof customerSchema>;

export const emptyCustomer: CustomerValues = {
  code: "",
  name: "",
  email: "",
  phone: "",
  city: "",
  creditLimit: "0",
  status: "aktif",
};

export function toValues(c: Customer): CustomerValues {
  return {
    code: c.code,
    name: c.name,
    email: c.email ?? "",
    phone: c.phone ?? "",
    city: c.city ?? "",
    creditLimit: c.creditLimit,
    status: c.status,
  };
}

export function toBody(v: CustomerValues): CustomerBody {
  return { ...v, email: v.email || undefined, phone: v.phone || undefined, city: v.city || undefined };
}
