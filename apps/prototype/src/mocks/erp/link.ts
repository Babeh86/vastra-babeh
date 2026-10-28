/**
 * Jembatan alur Engineering → PPIC. Dipanggil saat SO jalur Engineering dikonfirmasi ("Di PPIC")
 * dan saat seed: satu SO engineering = satu Order Request, lengkap BOM + routing.
 *
 * `orderRequestFromOrder` murni (tanpa koleksi) supaya bisa dipakai seed; `createOrderRequestForOrder`
 * membungkus + menyimpan ke koleksi (idempotent per soNumber).
 */
import { faker } from "@faker-js/faker/locale/id_ID";
import { branches } from "../master/branches.mock";
import { customers } from "../master/partners.mock";
import { machines } from "../master/machines.mock";
import { parts } from "../master/parts.mock";
import { categories } from "../master/references.mock";
import { issueNumber } from "../settings.mock";
import { orderRequests, ppicWorkOrders, productionWorkOrders, bonSimpan, bonPengambilan, invoices } from "./state";
import { buildBom, buildRouting, PRODUCTS } from "./ppic";
import type { BomLine, OrderRequest, WorkOrder } from "@/features/ppic/ppic.api";
import type { ProductionOperation, ProductionWorkOrder } from "@/features/production/production.api";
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
    bom,
    routing: buildRouting(seed, qty),
    shortageCount: bom.filter((l) => Number(l.shortage) > 0).length,
    bomRevision: 0,
    routingRevision: 0,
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

/**
 * WO PPIC dirilis → WO muncul di Production (008). Operasi diambil dari routing Order Request.
 * Idempotent: satu WO PPIC ↔ satu Production WO (dicek lewat nomor + orderRequestId).
 */
export function startProductionFor(wo: WorkOrder): ProductionWorkOrder {
  const existing = productionWorkOrders.all().find((p) => p.number === wo.number);
  if (existing) return existing;

  const request = orderRequests.find(wo.orderRequestId);
  const routing = request?.routing ?? [];
  const machinesList = machines.all();
  const operations: ProductionOperation[] = routing.map((op, i) => {
    const machine = machinesList.find((m) => m.name === op.machineName) ?? machinesList[i % machinesList.length]!;
    return {
      id: `${wo.id}-op-${i + 1}`,
      seq: op.seq,
      name: op.name,
      machineId: machine.id,
      machineName: machine.name,
      status: i === 0 ? "running" : "pending",
      qtyIn: wo.qty,
      qtyGood: "0",
      qtyReject: "0",
      operators: op.operators,
    };
  });

  return productionWorkOrders.insert({
    number: wo.number,
    orderNumber: request?.number ?? wo.orderRequestId,
    customerName: request?.customerName ?? "Customer",
    subAssembly: wo.subAssembly,
    qtyTarget: wo.qty,
    qtyGood: "0",
    qtyReject: "0",
    status: "in_progress",
    dueDate: wo.planFinish,
    operations,
  });
}

/**
 * WO Production selesai (semua operasi Done) → Bon Simpan menunggu PPIC (008).
 * Nilai unitCost memakai harga Inventory part FG (di prototipe: biaya aktual lengkap dihitung 008;
 * di sini disederhanakan = avgPrice × faktor, cukup untuk alur).
 * Idempotent: satu WO Production = satu Bon Simpan.
 */
export function createBonSimpanFor(wo: ProductionWorkOrder): void {
  if (bonSimpan.all().some((b) => b.woNumber === wo.number)) return;
  const request = orderRequests.all().find((r) => r.number === wo.orderNumber);
  const projectNumber = request?.soNumber ?? `SO/${wo.number}`;
  // Part FG dari master (kategori "FG"); bila tak ada, fallback ke part apa pun.
  const fgCatId = categories.all().find((c) => c.code === "FG")?.id;
  const fgParts = parts.all().filter((p) => p.categoryId === fgCatId);
  const part = fgParts.find((p) => p.name === wo.subAssembly)
    ?? fgParts.find((p) => request?.productName === p.name)
    ?? fgParts[0]
    ?? parts.all()[0]!;
  const unitCost = String(Math.round(Number(part.avgPrice || part.lastBuyPrice || "0") * 3));
  bonSimpan.insert({
    number: `BSB/2026/${String(new Date().getMonth() + 1).padStart(2, "0")}/${String(bonSimpan.all().length + 1).padStart(4, "0")}`,
    woNumber: wo.number,
    projectNumber,
    branchId: "br-jkt",
    store: "fg",
    status: "submitted",
    lines: [{ partCode: part.code, partName: part.name, qty: wo.qtyGood || wo.qtyTarget, unitCost }],
    createdAt: new Date().toISOString(),
  });
}

/**
 * PPIC membuat Bon Pengambilan dari kebutuhan material WO (007). Baris boleh ditentukan PPIC
 * (qty yang disetujui setelah memeriksa stok); tanpa `chosen`, diambil dari komponen beli BOM.
 * Warehouse menyetujui → stok keluar ke produksi. Idempotent: satu WO = satu bon aktif.
 */
export function createBonPengambilanFor(
  wo: WorkOrder,
  requestedBy: string,
  chosen?: { partCode: string; partName: string; qty: string; uom?: string }[],
): { id: string } | null {
  if (bonPengambilan.all().some((b) => b.woNumber === wo.number && b.status !== "rejected")) return null;
  const request = orderRequests.find(wo.orderRequestId);
  const materials = (request?.bom ?? []).filter((l) => l.type === "buy").slice(0, 6);
  const lines =
    chosen?.length
      ? chosen
      : (materials.length ? materials : request?.bom.slice(0, 3) ?? []).map((l) => ({
          partCode: l.code,
          partName: l.name,
          qty: l.qtyPer,
        }));
  if (!lines.length) return null;
  return bonPengambilan.insert({
    number: issueNumber("pickingSlip", "JKT") ?? `BPB/2026/${String(new Date().getMonth() + 1).padStart(2, "0")}/${String(bonPengambilan.all().length + 1).padStart(4, "0")}`,
    woNumber: wo.number,
    projectNumber: request?.soNumber ?? wo.orderRequestId,
    branchId: "br-jkt",
    status: "submitted",
    lines,
    requestedBy,
    createdAt: new Date().toISOString(),
  });
}

/**
 * Barang diambil gudang (surat jalan) → **draft** invoice (AR) di Accounting (010) sebagai
 * persiapan. AR belum diakui sebelum customer menerima barang; draft tidak dihitung di total AR.
 * Idempotent per `soNumber` (satu SO = satu invoice).
 */
export function createInvoiceForDelivery(input: {
  soNumber: string;
  customerName: string;
  branchId: string;
  branchName: string;
  total: string;
  receivedAt: string;
  status?: "draft" | "sent";
}): void {
  if (invoices.all().some((i) => i.soNumber === input.soNumber && i.status !== "void")) return;
  const due = new Date(input.receivedAt);
  due.setDate(due.getDate() + 30);
  invoices.insert({
    number: issueNumber("invoice", branches.find(input.branchId)?.code ?? "") ?? `INV/${new Date(input.receivedAt).toISOString().slice(0, 7).replace("-", "/")}/${String(invoices.all().length + 121).padStart(4, "0")}`,
    customerName: input.customerName,
    soNumber: input.soNumber,
    branchId: input.branchId,
    branchName: input.branchName,
    issueDate: input.receivedAt.slice(0, 10),
    dueDate: due.toISOString().slice(0, 10),
    total: input.total,
    paid: "0",
    outstanding: input.total,
    agingBucket: "current",
    status: input.status ?? "draft",
    kind: "regular",
  });
}

/**
 * Customer menerima barang (POD) → draft invoice menjadi AR resmi (`sent`). AR baru diakui
 * setelah barang diterima customer.
 */
export function activateInvoiceForDelivery(input: {
  soNumber: string;
  customerName: string;
  branchId: string;
  branchName: string;
  total: string;
  receivedAt: string;
}): void {
  const draft = invoices.all().find((i) => i.soNumber === input.soNumber && i.status === "draft");
  if (!draft) {
    createInvoiceForDelivery({ ...input, status: "sent" });
    return;
  }
  const due = new Date(input.receivedAt);
  due.setDate(due.getDate() + 30);
  invoices.update(draft.id, { status: "sent", issueDate: input.receivedAt.slice(0, 10), dueDate: due.toISOString().slice(0, 10) });
}
