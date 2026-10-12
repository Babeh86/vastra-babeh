/**
 * Jembatan alur Engineering → PPIC. Dipanggil saat SO jalur Engineering dikonfirmasi ("Di PPIC")
 * dan saat seed: satu SO engineering = satu Order Request, lengkap BOM + routing.
 *
 * `orderRequestFromOrder` murni (tanpa koleksi) supaya bisa dipakai seed; `createOrderRequestForOrder`
 * membungkus + menyimpan ke koleksi (idempotent per soNumber).
 */
import { faker } from "@faker-js/faker/locale/id_ID";
import { customers } from "../master/partners.mock";
import { orderRequests, ppicWorkOrders } from "./state";
import { buildBom, buildRouting, PRODUCTS } from "./ppic";
import type { BomLine, OrderRequest, WorkOrder } from "@/features/ppic/ppic.api";
import type { SalesOrderRow } from "../sales/orders";

/** Nama produk untuk SO engineering: pakai nama baris pertama SO, atau produk contoh. */
function productNameOf(so: SalesOrderRow): string {
  const first = so.lines.find((l) => l.type === "custom" || l.type === "part" || l.type === "service");
  return first?.name ?? PRODUCTS[0]!;
}

/** Bangun Order Request (murni) dari SO jalur Engineering. `index` untuk penomoran unik. */
export function orderRequestFromOrder(so: SalesOrderRow, index = 1): OrderRequest {
  const customerName = customers.find(so.customerId)?.name ?? "Customer";
  const qty = so.lines.reduce((n, l) => n + Number(l.qty || 0), 0) || 1;
  const productName = productNameOf(so);
  const seed = 7100 + index;

  faker.seed(seed);
  const bom = buildBom(productName, qty, seed);
  return {
    id: `or-so-${so.id}`,
    number: `OR-${String(index).padStart(3, "0")}`,
    soNumber: so.number,
    customerName,
    productName,
    qty: String(qty),
    status: "new",
    dueDate: so.date,
    fromLibrary: false,
    bom,
    routing: buildRouting(seed),
    shortageCount: bom.filter((l) => Number(l.shortage) > 0).length,
  };
}

/** Buat + simpan Order Request dari SO jalur Engineering. Idempotent per `soNumber`. */
export function createOrderRequestForOrder(so: SalesOrderRow): OrderRequest {
  const existing = orderRequests.all().find((r) => r.soNumber === so.number);
  if (existing) return existing;
  return orderRequests.insert(orderRequestFromOrder(so, orderRequests.all().length + 1));
}

/** Sub-assy level 1 yang harus dibuat sendiri (make) → dasar Work Order per sub-assy. */
function makeSubAssemblies(bom: BomLine[]): BomLine[] {
  const subs = bom.filter((l) => l.level === 1 && l.type === "make");
  return subs.length ? subs : [bom[0]!];
}

/** Rilis Work Order (per sub-assy) untuk sebuah Order Request — dibuat saat PPIC menyiapkan rencana. */
export function releaseWorkOrdersFor(request: OrderRequest): WorkOrder[] {
  const existing = ppicWorkOrders.all().filter((w) => w.orderRequestId === request.id);
  if (existing.length) return existing;
  const today = new Date();
  const created = makeSubAssemblies(request.bom).map((sub, i) => {
    const idx = ppicWorkOrders.all().length + i + 1;
    const op = request.routing[i % request.routing.length]!;
    return ppicWorkOrders.insert({
      number: `WO-2610-${String(idx).padStart(3, "0")}`,
      orderRequestId: request.id,
      subAssembly: sub.name,
      qty: request.qty,
      qtyDone: "0",
      status: "created" as const,
      machineName: op.machineName,
      planStart: today.toISOString().slice(0, 10),
      planFinish: new Date(today.getTime() + 7 * 86_400_000).toISOString().slice(0, 10),
      inventoryReady: request.shortageCount === 0,
    });
  });
  return created;
}
