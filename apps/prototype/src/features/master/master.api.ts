/**
 * KONTRAK + CLIENT Master Data. Semua objek memakai pola CRUD yang sama (lihat lib/crud.ts):
 *
 *   /master/parts        Part        · minQty per cabang, harga Decimal
 *   /master/services     Service     · jasa
 *   /master/customers    Customer
 *   /master/suppliers    Supplier
 *   /master/machines     Machine     · mesin & workstation (hanya cabang produksi)
 *   /master/branches     Branch      · + lokasi (nested `locations[]`)
 *   /master/users        User        · password hanya dikirim, tidak pernah dibaca
 *   /master/roles        Role        · permissions[]; role bawaan tidak bisa dihapus
 *   /master/references/{uom|categories|materials}  Reference · code + name
 *   /master/positions    Position    · jabatan operator + tarif/jam (dipakai Engineering & Production)
 *   GET /master/permissions  → PermissionGroup[]  (katalog izin untuk editor role)
 *   GET /master/me           → Me  (cabang & peran user yang masuk)
 *
 *   Tiap koleksi: GET ?q=&status=&page=&pageSize=&sort= · GET {id} · POST (201 | 422 fieldErrors |
 *   409 duplicate) · PUT {id} · DELETE {id} (204 | 409 in_use)
 */
import { useQuery } from "@tanstack/react-query";
import { toDecimal, type Decimal } from "@ozwals/types";
import { client } from "@/core/api";
import { crudApi, crudQueries, type ActiveStatus } from "./lib/crud";

type Base = { id: string; createdAt: string; status: ActiveStatus };

// ── Referensi kecil ─────────────────────────────────────────────────────────
export type ReferenceKind = "uom" | "categories" | "materials";
export type Reference = Base & { code: string; name: string };
export type ReferenceBody = Omit<Reference, "id" | "createdAt">;
const referenceApis = {
  uom: crudApi<Reference, Reference, ReferenceBody>("/master/references/uom", (r) => r),
  categories: crudApi<Reference, Reference, ReferenceBody>("/master/references/categories", (r) => r),
  materials: crudApi<Reference, Reference, ReferenceBody>("/master/references/materials", (r) => r),
};
export const referenceQueries = {
  uom: crudQueries("master-uom", referenceApis.uom),
  categories: crudQueries("master-categories", referenceApis.categories),
  materials: crudQueries("master-materials", referenceApis.materials),
};

// ── Jabatan operator (+ tarif per jam) ──────────────────────────────────────
/** Tarif khusus untuk satu workstation (menimpa tarif dasar jabatan). */
export type PositionWorkstationRate = { machineId: string; hourlyRate: string };
type RawPosition = Base & { code: string; name: string; hourlyRate: string; workstationRates?: PositionWorkstationRate[] };
export type Position = Omit<RawPosition, "hourlyRate"> & { hourlyRate: Decimal; workstationRates: PositionWorkstationRate[] };
export type PositionBody = Omit<RawPosition, "id" | "createdAt">;
export const positionApi = crudApi<RawPosition, Position, PositionBody>("/master/positions", (r) => ({ ...r, hourlyRate: toDecimal(r.hourlyRate), workstationRates: r.workstationRates ?? [] }));
export const positionQueries = crudQueries("master-positions", positionApi);

/**
 * Tarif per jam untuk seorang operator pada sebuah workstation.
 *
 * Tarif khusus workstation (bila ada) menimpa tarif dasar jabatan. Dipakai Engineering (006)
 * saat menghitung labor estimasi dan Production (008) saat menghitung biaya tenaga kerja aktual.
 */
export function rateFor(position: Pick<Position, "hourlyRate" | "workstationRates"> | undefined, machineId?: string): Decimal {
  if (!position) return toDecimal("0");
  const override = machineId ? position.workstationRates.find((r) => r.machineId === machineId) : undefined;
  return override ? toDecimal(override.hourlyRate) : position.hourlyRate;
}

// ── Cabang & lokasi ─────────────────────────────────────────────────────────
export type Location = { id: string; code: string; name: string };
export type Branch = Base & { code: string; name: string; address?: string; isProduction: boolean; locations: Location[] };
export type BranchBody = Omit<Branch, "id" | "createdAt" | "locations"> & { locations: Array<Omit<Location, "id"> & { id?: string }> };
export const branchApi = crudApi<Branch, Branch, BranchBody>("/master/branches", (r) => r);
export const branchQueries = crudQueries("master-branches", branchApi);

// ── Part ────────────────────────────────────────────────────────────────────
type RawPart = Base & {
  code: string;
  name: string;
  categoryId: string;
  uomId: string;
  /** Multi-UoM: UoM beli & pakai + faktor ke UoM dasar (1 UoM = N dasar). */
  buyUomId?: string;
  buyFactor?: string;
  useUomId?: string;
  useFactor?: string;
  /** Kelipatan pembelian minimum (lot sizing MRP). */
  moq?: string;
  materialId?: string;
  lastBuyPrice: string;
  avgPrice: string;
  sellPrice?: string;
  leadTimeDays: number;
  mainSupplierId?: string;
  imageUrl?: string;
  /** branchId → qty minimum (Decimal string). */
  minQty: Record<string, string>;
};
export type Part = Omit<RawPart, "lastBuyPrice" | "avgPrice" | "sellPrice"> & {
  lastBuyPrice: Decimal;
  avgPrice: Decimal;
  sellPrice?: Decimal;
};
export type PartBody = Omit<RawPart, "id" | "createdAt" | "avgPrice">;
export const partApi = crudApi<RawPart, Part, PartBody>("/master/parts", (r) => ({
  ...r,
  lastBuyPrice: toDecimal(r.lastBuyPrice),
  avgPrice: toDecimal(r.avgPrice),
  sellPrice: r.sellPrice ? toDecimal(r.sellPrice) : undefined,
}));
export const partQueries = crudQueries("master-parts", partApi);

/**
 * Margin kotor % = (harga jual − harga Inventory) ÷ harga jual.
 *
 * Harga jual **tidak** berubah otomatis saat harga Inventory naik (keputusan 002); nilai ini hanya
 * dipakai untuk menandai part yang marginnya ≤ 0 agar diubah manual. `null` bila tak ada harga jual.
 */
export function marginPctOf(part: Pick<Part, "sellPrice" | "avgPrice">): number | null {
  if (!part.sellPrice) return null;
  const sell = Number(part.sellPrice);
  if (sell <= 0) return null;
  return ((sell - Number(part.avgPrice)) / sell) * 100;
}

// ── Detail Part: riwayat harga beli & reservasi (PRD 002, dari 007/009) ─────
/** Satu pembelian lampau: dipakai tabel & ringkasan riwayat harga. */
export type PriceHistoryPoint = { date: string; vendorName: string; poNumber: string; unitPrice: string; qty: string };
export type PriceHistory = { items: PriceHistoryPoint[]; min: string | null; max: string | null; avg12m: string | null };

/** Stok yang dicadangkan untuk satu project/SO (dari reservasi PPIC, 007). */
export type PartReservation = { projectNumber: string; qty: string; reservedAt?: string };
export type PartReservations = { items: PartReservation[]; totalReserved: string };

export const getPartPriceHistory = (id: string) => client.get<PriceHistory>(`/master/parts/${id}/price-history`);
export const usePartPriceHistory = (id: string | undefined) =>
  useQuery({ queryKey: ["master-parts", "price-history", id], queryFn: () => getPartPriceHistory(id!), enabled: !!id });

export const getPartReservations = (id: string) => client.get<PartReservations>(`/master/parts/${id}/reservations`);
export const usePartReservations = (id: string | undefined) =>
  useQuery({ queryKey: ["master-parts", "reservations", id], queryFn: () => getPartReservations(id!), enabled: !!id });

// ── Jasa ────────────────────────────────────────────────────────────────────
type RawService = Base & { code: string; name: string; uomId: string; price: string };
export type Service = Omit<RawService, "price"> & { price: Decimal };
export type ServiceBody = Omit<RawService, "id" | "createdAt">;
export const serviceApi = crudApi<RawService, Service, ServiceBody>("/master/services", (r) => ({ ...r, price: toDecimal(r.price) }));
export const serviceQueries = crudQueries("master-services", serviceApi);

// ── Customer & Supplier (bentuk mitra yang sama) ────────────────────────────
type RawPartner = Base & {
  code: string;
  name: string;
  npwp?: string;
  address?: string;
  city?: string;
  phone?: string;
  email?: string;
  contactName?: string;
  paymentTermDays: number;
};
type RawCustomer = RawPartner & { creditLimit: string };
export type Customer = Omit<RawCustomer, "creditLimit"> & { creditLimit: Decimal };
export type CustomerBody = Omit<RawCustomer, "id" | "createdAt">;
export const customerApi = crudApi<RawCustomer, Customer, CustomerBody>("/master/customers", (r) => ({ ...r, creditLimit: toDecimal(r.creditLimit) }));
export const customerQueries = crudQueries("master-customers", customerApi);

export type Supplier = RawPartner & { leadTimeDays: number };
export type SupplierBody = Omit<Supplier, "id" | "createdAt">;
export const supplierApi = crudApi<Supplier, Supplier, SupplierBody>("/master/suppliers", (r) => r);
export const supplierQueries = crudQueries("master-suppliers", supplierApi);

// ── Mesin & workstation ─────────────────────────────────────────────────────
export type MachineType = "machine" | "workstation";
type RawMachine = Base & {
  code: string;
  name: string;
  type: MachineType;
  branchId: string;
  hoursPerDay: number;
  workDaysPerMonth: number;
  oeePct: number;
  hourlyRate: string;
};
export type Machine = Omit<RawMachine, "hourlyRate"> & { hourlyRate: Decimal };
export type MachineBody = Omit<RawMachine, "id" | "createdAt">;
export const machineApi = crudApi<RawMachine, Machine, MachineBody>("/master/machines", (r) => ({ ...r, hourlyRate: toDecimal(r.hourlyRate) }));
export const machineQueries = crudQueries("master-machines", machineApi);

// ── Role & izin ─────────────────────────────────────────────────────────────
export type Role = Base & { code: string; name: string; permissions: string[]; builtIn: boolean };
export type RoleBody = Omit<Role, "id" | "createdAt" | "builtIn">;
export const roleApi = crudApi<Role, Role, RoleBody>("/master/roles", (r) => r);
export const roleQueries = crudQueries("master-roles", roleApi);

export type PermissionGroup = { domain: string; codes: string[] };
export const listPermissions = () => client.get<PermissionGroup[]>("/master/permissions");

// ── User ────────────────────────────────────────────────────────────────────
export type User = Base & { name: string; email: string; roleId: string; branchId: string | null };
export type UserBody = Omit<User, "id" | "createdAt"> & { password?: string };
export const userApi = crudApi<User, User, UserBody>("/master/users", (r) => r);
export const userQueries = crudQueries("master-users", userApi);

// ── User yang masuk ─────────────────────────────────────────────────────────
export type Me = { id: string; name: string; email: string; roleId: string | null; branchId: string | null; isSuperadmin: boolean };
export const getMe = () => client.get<Me>("/master/me");
export const useMe = () => useQuery({ queryKey: ["master-me"], queryFn: getMe, staleTime: 5 * 60_000 });
