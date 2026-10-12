/**
 * Domain ERP baru (007–011): seed lengkap & saling terhubung.
 *
 * Semua baris di sini merujuk **master data nyata** (customer, supplier, user, part, mesin,
 * cabang) dan dokumen penjualan nyata (SO jalur Engineering), jadi nomor/relasi antar modul
 * konsisten: Order Request ← SO Engineering, Work Order ← Order Request, PO ← Purchase Request,
 * Invoice ← Surat Jalan diterima, AP ← PO ditutup, dan seterusnya.
 *
 * Deterministik (`faker.seed`) supaya data sama tiap reset.
 */
import { faker } from "@faker-js/faker/locale/id_ID";
import { branches, BRANCH_JAKARTA } from "../master/branches.mock";
import { parts, type PartRow } from "../master/parts.mock";
import { machines } from "../master/machines.mock";
import { categories } from "../master/references.mock";
import { customers, suppliers } from "../master/partners.mock";
import { users } from "../master/users.mock";
import { orders } from "../sales/state";
import type {
  BomLine,
  MachineLoad,
  OrderRequest,
  RoutingOp,
  WorkOrder,
} from "@/features/ppic/ppic.api";

const branchName = (id: string) => branches.find(id)?.name ?? id;
const userName = (id: string) => users.find(id)?.name ?? id;
const catCode = (partId: string) =>
  categories.find(parts.find(partId)?.categoryId ?? "")?.code ?? "";
const partName = (id: string) => parts.find(id)?.name ?? id;
const partCode = (id: string) => parts.find(id)?.code ?? id;
const partUom = (id: string) => parts.find(id)?.uomId ?? "";
const uomName = (uomId: string) => uomId;

/** Produk yang diproduksi — nama cocok dengan part kategori FG di master. */
export const PRODUCTS = [
  "Belt Conveyor Unit 800 x 6 m",
  "Belt Conveyor Unit 1000 x 12 m",
  "Rangka Conveyor 6 m (sub-assy)",
  "Idler Set Troughing 35°",
  "Panel Kontrol Conveyor 7.5 kW",
  "Hopper Feeder 2 m³",
];

/** Bahan mentah yang dipakai BOM, dipilih dari master part per kategori. */
const RAW_BY_CAT: Record<string, string[]> = {
  PLAT: [],
  FASTENER: [],
  BEARING: [],
  ROLLER: [],
  MOTOR: [],
  CONSUMABLE: [],
  ELECTRIC: [],
};

export function indexParts() {
  for (const cat of Object.keys(RAW_BY_CAT)) {
    RAW_BY_CAT[cat] = parts
      .all()
      .filter((p) => p.status === "aktif" && categories.find(p.categoryId)?.code === cat)
      .map((p) => p.id);
  }
}

function pickFrom(pool: string[], n: number, seed: number): string[] {
  faker.seed(seed);
  return faker.helpers.arrayElements(pool, Math.min(n, pool.length));
}

/** Bangun BOM 3 level untuk satu produk, memakai part master nyata. */
export function buildBom(productName: string, qty: number, seed: number): BomLine[] {
  faker.seed(seed);
  const fg = parts.all().find((p) => p.name === productName);
  const lines: BomLine[] = [];
  let n = 0;
  const line = (
    level: 0 | 1 | 2,
    p: PartRow | undefined,
    code: string,
    name: string,
    uom: string,
    qtyPer: string,
    type: BomLine["type"],
    scrap: string,
    lead: number,
    supplierId?: string,
  ): void => {
    const onHand = type === "make" ? "0" : String(faker.number.int({ min: 0, max: 200 }));
    const gross =
      type === "make" ? qtyPer : String(Math.ceil(Number(qtyPer) * (1 + Number(scrap) / 100)));
    const shortage = type === "buy" ? String(Math.max(0, Number(gross) - Number(onHand))) : "0";
    lines.push({
      id: `bom-${seed}-${n++}`,
      level,
      code: p?.code ?? code,
      name: p?.name ?? name,
      uom: p?.uomId ? uomName(p.uomId) : uom,
      qtyPer,
      type,
      scrapPct: scrap,
      leadTimeDays: lead,
      supplierName: supplierId ? suppliers.find(supplierId)?.name : undefined,
      onHand,
      reserved: "0",
      shortage,
      poLatest: Number(shortage) > 0 ? "2026-10-18" : null,
    });
  };

  line(0, fg, "FG-000", productName, "SET", String(qty), "make", "0", 0);

  // Sub-assy + part beli (2 level di bawah FG).
  const subCount = faker.number.int({ min: 2, max: 3 });
  const rawCats = ["PLAT", "ROLLER", "MOTOR", "BEARING", "ELECTRIC", "CONSUMABLE", "FASTENER"];
  for (let s = 0; s < subCount; s += 1) {
    const subName = `${faker.helpers.arrayElement(["Rangka", "Rangkaian", "Modul", "Unit"])} ${productName.split(" ")[0]} ${s + 1}`;
    line(1, undefined, `SUB-${seed}-${s}`, subName, "SET", String(qty), "make", "0", 0);
    const picks = pickFrom(
      RAW_BY_CAT[faker.helpers.arrayElement(rawCats)] ?? [],
      faker.number.int({ min: 2, max: 4 }),
      seed + s + 1,
    );
    for (const partId of picks) {
      const p = parts.find(partId)!;
      line(
        2,
        p,
        p.code,
        p.name,
        p.uomId,
        String(faker.number.int({ min: 1, max: 12 }) * qty),
        "buy",
        faker.helpers.arrayElement(["0", "2", "5"]),
        p.leadTimeDays,
        p.mainSupplierId,
      );
    }
  }
  // Material pendukung (consumable) di level 1.
  const consumables = pickFrom(RAW_BY_CAT.CONSUMABLE ?? [], 2, seed + 99);
  for (const partId of consumables) {
    const p = parts.find(partId)!;
    line(
      1,
      p,
      p.code,
      p.name,
      p.uomId,
      String(faker.number.int({ min: 2, max: 10 }) * qty),
      "buy",
      "8",
      p.leadTimeDays,
      p.mainSupplierId,
    );
  }
  return lines;
}

/** Routing dari mesin master nyata. */
export function buildRouting(seed: number): RoutingOp[] {
  faker.seed(seed);
  const pool = machines.all();
  const ops = [
    "Cutting",
    "Bending",
    "Welding",
    "Machining",
    "Finishing / Coating",
    "Assembly & Packing",
  ];
  return ops.map((name, i) => {
    const m = pool[(seed + i) % pool.length]!;
    const run = faker.number.int({ min: 3, max: 14 });
    const load = ((run * 4 + 20) / 60).toFixed(1);
    return {
      id: `op-${seed}-${i}`,
      seq: (i + 1) * 10,
      name,
      machineName: m.name,
      setupMin: String(faker.helpers.arrayElement([15, 20, 25, 30, 40])),
      runMinPerUnit: String(run),
      operators: faker.number.int({ min: 1, max: 3 }),
      loadHours: load,
      bottleneck: name === "Welding",
    };
  });
}

export type ErpPpicSeed = {
  requests: OrderRequest[];
  workOrders: WorkOrder[];
  machineLoad: MachineLoad[];
};

export function buildPpicSeed(): ErpPpicSeed {
  indexParts();
  faker.seed(701);
  const engOrders = orders.all().filter((o) => o.kind === "engineering");
  const custList = customers.all().filter((c) => c.status === "aktif");
  const requests: OrderRequest[] = [];

  const statuses: OrderRequest["status"][] = [
    "new",
    "bom",
    "mrp",
    "ready",
    "in_production",
    "done",
  ];
  const count = Math.max(8, engOrders.length + 4);
  for (let i = 0; i < count; i += 1) {
    const productName = PRODUCTS[i % PRODUCTS.length]!;
    const qty = String(faker.number.int({ min: 1, max: 5 }));
    const seed = 7100 + i;
    const so = engOrders[i];
    const cust = so ? customers.find(so.customerId) : custList[i % custList.length];
    const status = statuses[i % statuses.length]!;
    const bom = buildBom(productName, Number(qty), seed);
    requests.push({
      id: `or-${i + 1}`,
      number: `OR-${String(i + 1).padStart(3, "0")}`,
      soNumber: so?.number ?? `SO/2026/10/${String(100 + i).padStart(4, "0")}`,
      customerName: cust?.name ?? "Customer",
      productName,
      qty,
      status,
      dueDate: new Date(Date.now() + (10 + i * 2) * 86_400_000).toISOString().slice(0, 10),
      fromLibrary: i % 3 !== 0,
      bom,
      routing: buildRouting(seed),
      shortageCount: bom.filter((l) => Number(l.shortage) > 0).length,
    });
  }

  // Work Order per sub-assy dari routing Order Request.
  const workOrders: WorkOrder[] = [];
  const woStatuses: WorkOrder["status"][] = [
    "created",
    "released",
    "in_progress",
    "done",
    "closed",
  ];
  requests.forEach((r, ri) => {
    const subs = r.bom.filter((l) => l.level === 1 && l.type === "make").slice(0, 2);
    subs.forEach((sub, si) => {
      const idx = workOrders.length;
      const status =
        r.status === "done"
          ? "closed"
          : r.status === "in_production"
            ? si === 0
              ? "in_progress"
              : "released"
            : woStatuses[idx % 3]!;
      workOrders.push({
        id: `wo-${idx + 1}`,
        number: `WO-2610-${String(idx + 1).padStart(3, "0")}`,
        orderRequestId: r.id,
        subAssembly: sub.name,
        qty: r.qty,
        qtyDone:
          status === "done" || status === "closed"
            ? r.qty
            : status === "in_progress"
              ? String(Math.max(0, Math.floor(Number(r.qty) / 2)))
              : "0",
        status,
        machineName: r.routing[si % r.routing.length]!.machineName,
        planStart: new Date(Date.now() + (ri - 2) * 86_400_000).toISOString().slice(0, 10),
        planFinish: new Date(Date.now() + (ri + 5) * 86_400_000).toISOString().slice(0, 10),
        inventoryReady: r.shortageCount === 0,
      });
    });
  });

  // Beban mesin dari routing semua WO aktif.
  const load: Record<string, number> = {};
  for (const r of requests.filter((x) => x.status !== "done")) {
    for (const op of r.routing)
      load[op.machineName] = (load[op.machineName] ?? 0) + Number(op.loadHours);
  }
  const machineLoad: MachineLoad[] = machines
    .all()
    .filter((m) => load[m.name])
    .map((m) => {
      const capacity = (m.hoursPerDay * m.workDaysPerMonth * (m.oeePct / 100)).toFixed(1);
      const l = (load[m.name] ?? 0).toFixed(1);
      const pct = ((Number(l) / Number(capacity)) * 100).toFixed(1);
      return {
        id: m.id,
        name: m.name,
        loadHours: l,
        capacityHours: capacity,
        loadPct: pct,
        overload: Number(pct) > 100,
      };
    });

  return { requests, workOrders, machineLoad };
}

/** Ekspor kecil untuk dipakai modul lain (production/purchase/dashboard). */
export const erpHelpers = {
  branchName,
  userName,
  catCode,
  partName,
  partCode,
  partUom,
  BRANCH_JAKARTA,
};
