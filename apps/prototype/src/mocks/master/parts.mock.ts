/** /master/parts dan /master/services. Part merujuk uom/kategori/material/supplier/cabang. */
import { faker } from "@faker-js/faker/locale/id_ID";
import { createCollection, http, notFound, ok, requireAuth, say, type Say } from "@ozwals/mock-server";
import { crudHandlers, decimalField, required, uniqueCode, type FieldErrors } from "./crud";
import { categories, materials, uoms } from "./references.mock";
import { branches } from "./branches.mock";
import { suppliers } from "./partners.mock";

export type PartRow = {
  id: string;
  code: string;
  name: string;
  categoryId: string;
  uomId: string;
  /** Multi-UoM: UoM beli & pakai + faktor ke UoM dasar (1 UoM = N dasar). */
  buyUomId?: string;
  buyFactor?: string;
  useUomId?: string;
  useFactor?: string;
  materialId?: string;
  /** Kelipatan pembelian minimum (lot sizing MRP). */
  moq?: string;
  lastBuyPrice: string;
  avgPrice: string;
  sellPrice?: string;
  leadTimeDays: number;
  mainSupplierId?: string;
  imageUrl?: string;
  minQty: Record<string, string>;
  status: "aktif" | "nonaktif";
  createdAt: string;
};

export type ServiceRow = { id: string; code: string; name: string; uomId: string; price: string; status: "aktif" | "nonaktif"; createdAt: string };

const CATALOG: Record<string, string[]> = {
  BEARING: ["Bearing UCP 205", "Bearing UCF 206", "Bearing 6204 ZZ", "Bearing 6305 2RS", "Pillow Block UCP 208", "Bushing Bronze 25x30", "Bearing Housing SN 510", "Thrust Bearing 51105"],
  ROLLER: ["Carrying Roller Ø89 x 380", "Carrying Roller Ø108 x 465", "Impact Roller Ø108 x 380", "Return Roller Ø89 x 1150", "Guide Roller Ø76 x 200", "Head Pulley Ø400 x 950", "Tail Pulley Ø315 x 950", "Snub Pulley Ø250 x 950"],
  BELT: ["Belt EP 200 3Ply 800mm", "Belt EP 315 4Ply 1000mm", "Belt PVC Hijau 2mm", "Belt Modular 50mm", "Sabuk V A-52", "Sabuk V B-60", "Timing Belt HTD 8M", "Belt Fastener Flexco 190"],
  MOTOR: ["Motor 3 Phase 5.5 kW", "Motor 3 Phase 7.5 kW", "Gearbox WPA 60 1:30", "Gear Motor 2.2 kW 1:20", "Inverter 5.5 kW", "Kopling Flexible FCL 140", "Gearbox Helical R47", "Motor Brake 3 kW"],
  PLAT: ["Plat SS400 1.0 mm 4x8", "Plat SS400 2.0 mm 4x8", "Plat SUS304 1.2 mm 4x8", "Besi Siku 50x50x5", "Besi UNP 100", "Pipa Ø60 x 6000", "Hollow 40x40x2", "Plat Bordes 3 mm"],
  FASTENER: ["Baut M12x40 HTB", "Baut M16x60 HTB", "Mur M12", "Mur M16", "Ring Per M12", "Baut Anchor M12", "Baut Tanam M10", "Dyna Bolt M10"],
  ELECTRIC: ["Limit Switch XCK", "Photo Sensor E3Z", "Push Button 22mm", "Emergency Stop", "Kontaktor 25A", "MCB 3P 32A", "Pull Cord Switch", "Belt Sway Switch"],
  FG: ["Belt Conveyor Unit 800 x 6 m", "Belt Conveyor Unit 1000 x 12 m", "Rangka Conveyor 6 m (sub-assy)", "Idler Set Troughing 35°", "Panel Kontrol Conveyor 7.5 kW", "Hopper Feeder 2 m³"],
  CONSUMABLE: ["Kawat Las ER70S 1.2", "Elektroda RB 2.6", "Cat Powder RAL 7035", "Thinner A", "Gas CO2 25 kg", "Batu Gerinda 4 inch", "Amplas #120", "Grease EP2"],
};

export const parts = createCollection<PartRow>(
  "master-parts",
  () => {
    faker.seed(44);
    const cats = categories.all();
    const mats = materials.all();
    const sups = suppliers.all();
    const brs = branches.all();
    const uomBy = (code: string) => uoms.all().find((u) => u.code === code)?.id ?? uoms.all()[0]!.id;
    let n = 0;
    return cats.flatMap((cat) =>
      (CATALOG[cat.code] ?? []).map((name) => {
        n += 1;
        const buy = faker.number.int({ min: 15, max: 4500 }) * 1000;
        const uom = cat.code === "FG" ? "SET" : cat.code === "PLAT" ? (name.startsWith("Pipa") || name.startsWith("Besi") || name.startsWith("Hollow") ? "BTG" : "LBR") : cat.code === "CONSUMABLE" ? faker.helpers.arrayElement(["KG", "PCS", "LTR"]) : "PCS";
        const uomId = uomBy(uom);
        // Multi-UoM: barang lembaran/batang dibeli per LBR/BTG tetapi dipakai per M²/M; sisanya 1:1.
        const perLength = name.startsWith("Pipa") || name.startsWith("Besi") || name.startsWith("Hollow");
        const multi = cat.code === "PLAT";
        const factor = multi ? (perLength ? "6" : "2.972") : "1";
        return {
          id: `part-${n}`,
          code: `${cat.code.slice(0, 3)}-${String(n).padStart(4, "0")}`,
          name,
          categoryId: cat.id,
          uomId,
          buyUomId: uomId,
          buyFactor: "1",
          useUomId: uomBy(multi ? (perLength ? "M" : "M2") : uom),
          useFactor: factor,
          materialId: cat.code === "PLAT" ? faker.helpers.arrayElement(mats.filter((m) => m.code !== "NA")).id : mats.find((m) => m.code === "NA")!.id,
          moq: String(faker.helpers.arrayElement([1, 1, 1, 5, 10, 25])),
          lastBuyPrice: String(buy),
          avgPrice: String(Math.round(buy * faker.number.float({ min: 0.95, max: 1.02 }))),
          sellPrice: String(Math.round((buy * faker.number.float({ min: 1.2, max: 1.45 })) / 1000) * 1000),
          leadTimeDays: faker.helpers.arrayElement([3, 7, 14, 21]),
          mainSupplierId: faker.helpers.arrayElement(sups).id,
          minQty: Object.fromEntries(brs.map((b) => [b.id, String(b.isProduction ? faker.number.int({ min: 5, max: 40 }) : faker.number.int({ min: 0, max: 10 }))])),
          status: faker.helpers.weightedArrayElement([{ value: "aktif" as const, weight: 9 }, { value: "nonaktif" as const, weight: 1 }]),
          createdAt: faker.date.past({ years: 2 }).toISOString(),
        };
      }),
    );
  },
  { searchFields: ["code", "name"], idPrefix: "part" },
);

export const services = createCollection<ServiceRow>(
  "master-services",
  () => {
    const jam = uoms.all().find((u) => u.code === "JAM")!.id;
    const paket = uoms.all().find((u) => u.code === "PAKET")!.id;
    const m = uoms.all().find((u) => u.code === "M")!.id;
    const items: [string, string, string, number][] = [
      ["JS-001", "Jasa Pemasangan Conveyor", paket, 7_500_000], ["JS-002", "Jasa Vulkanisir Belt", m, 350_000], ["JS-003", "Jasa Splicing Belt (Hot)", paket, 4_500_000],
      ["JS-004", "Jasa Splicing Belt (Mechanical)", paket, 1_750_000], ["JS-005", "Jasa Alignment Pulley", jam, 450_000], ["JS-006", "Jasa Penggantian Roller", jam, 300_000],
      ["JS-007", "Jasa Perbaikan Gearbox", paket, 3_250_000], ["JS-008", "Jasa Rewinding Motor", paket, 2_800_000], ["JS-009", "Jasa Fabrikasi Rangka (per jam)", jam, 275_000],
      ["JS-010", "Jasa Pengelasan (per jam)", jam, 250_000], ["JS-011", "Jasa Pengecatan Powder Coating", m, 185_000], ["JS-012", "Jasa Komisioning & Uji Coba", paket, 5_000_000],
      ["JS-013", "Jasa Survey & Pengukuran", paket, 1_500_000], ["JS-014", "Jasa Preventive Maintenance", paket, 2_250_000], ["JS-015", "Jasa Transportasi & Mobilisasi", paket, 3_000_000],
    ];
    return items.map(([code, name, uomId, price], i) => ({ id: `svc-${i + 1}`, code, name, uomId, price: String(price), status: "aktif" as const, createdAt: "2026-01-01T00:00:00.000Z" }));
  },
  { searchFields: ["code", "name"], idPrefix: "svc" },
);

function validatePart(s: Say, body: Partial<PartRow>, selfId?: string): FieldErrors {
  const errors = uniqueCode(parts, s, body.code, selfId);
  required(s, errors, "name", body.name);
  required(s, errors, "categoryId", body.categoryId);
  required(s, errors, "uomId", body.uomId);
  decimalField(s, errors, "lastBuyPrice", body.lastBuyPrice);
  decimalField(s, errors, "sellPrice", body.sellPrice, { optional: true });
  if (body.leadTimeDays === undefined || body.leadTimeDays < 0) errors.leadTimeDays = [s("Lead time tidak valid.", "Invalid lead time.")];
  for (const [branchId, qty] of Object.entries(body.minQty ?? {})) decimalField(s, errors, `minQty.${branchId}`, qty);
  return errors;
}

export function partHandlers(base: string) {
  return [
    ...crudHandlers<PartRow>({
      url: `${base}/master/parts`,
      collection: parts,
      permission: { read: "master.part.read", write: "master.part.write" },
      notFoundMessage: ["Part tidak ditemukan.", "Part not found."],
      validate: (s, body, selfId) => validatePart(s, body, selfId),
      // avgPrice dihitung dari pergerakan stok (modul 003); part baru mulai dari harga beli.
      normalize: (body) => {
        const current = parts.all().find((p) => p.code === body.code);
        return { ...body, avgPrice: current?.avgPrice ?? body.lastBuyPrice ?? "0" };
      },
    }),

    /**
     * Riwayat harga beli part (PRD 002 dari 009). Di prototipe dibangkitkan deterministik dari
     * harga beli terakhir part + daftar supplier; saat modul 009 ada, isinya diganti dari PO
     * yang sudah diterima tanpa mengubah bentuk respons.
     */
    http.get(`${base}/master/parts/:id/price-history`, ({ request, params }) => {
      const g = requireAuth(request, "master.part.read");
      if (g.response) return g.response;
      const part = parts.find(String(params.id));
      if (!part) return notFound(say(request)("Part tidak ditemukan.", "Part not found."));
      return ok(buildPriceHistory(part));
    }),

    /**
     * Stok tercadang per project (PRD 002 dari 007). Kosong sampai reservasi PPIC mengisinya;
     * bentuk respons sudah siap dipakai.
     */
    http.get(`${base}/master/parts/:id/reservations`, ({ request, params }) => {
      const g = requireAuth(request, "master.part.read");
      if (g.response) return g.response;
      const part = parts.find(String(params.id));
      if (!part) return notFound(say(request)("Part tidak ditemukan.", "Part not found."));
      return ok(buildReservations(part));
    }),

    ...crudHandlers<ServiceRow>({
      url: `${base}/master/services`,
      collection: services,
      permission: { read: "master.service.read", write: "master.service.write" },
      notFoundMessage: ["Jasa tidak ditemukan.", "Service not found."],
      validate: (s, body, selfId) => {
        const errors = uniqueCode(services, s, body.code, selfId);
        required(s, errors, "name", body.name);
        required(s, errors, "uomId", body.uomId);
        return decimalField(s, errors, "price", body.price);
      },
    }),
  ];
}

/**
 * Sumber mutasi pembelian untuk riwayat harga beli. Diisi modul inventory saat dimuat
 * (`setPurchaseMovementSource`) supaya tidak ada impor melingkar antara master & inventory.
 */
export type PurchaseMovement = { partId: string; type?: string; date: string; number: string; refNumber?: string; unitCost: string; qty: string; counterparty?: { kind: string; name: string } };
let purchaseMovementSource: () => PurchaseMovement[] = () => [];
export function setPurchaseMovementSource(fn: () => PurchaseMovement[]): void {
  purchaseMovementSource = fn;
}

/**
 * Riwayat harga beli part: dari mutasi pembelian nyata (009) bila ada; bila belum, deterministik
 * dari harga beli terakhir + daftar supplier. Bentuk respons sama, jadi UI tidak berubah saat
 * backend nyata menggantikannya.
 */
function buildPriceHistory(part: PartRow) {
  // Pembelian nyata: PURCHASE_IN atau barang masuk manual dari supplier.
  const real = purchaseMovementSource()
    .filter((m) => m.partId === part.id && (m.type === undefined || m.type === "PURCHASE_IN" || m.type === "MANUAL_IN"))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 12)
    .map((m) => ({ date: m.date.slice(0, 10), vendorName: m.counterparty?.name ?? "—", poNumber: m.refNumber ?? m.number, unitPrice: m.unitCost, qty: String(Math.abs(Number(m.qty))) }));
  if (real.length) {
    const prices = real.map((i) => Number(i.unitPrice));
    return { items: real, min: String(Math.min(...prices)), max: String(Math.max(...prices)), avg12m: String(Math.round(prices.reduce((n, p) => n + p, 0) / prices.length)) };
  }
  // Fallback deterministik (belum ada pembelian tercatat untuk part ini).
  faker.seed(part.code.split("").reduce((n, c) => n + c.charCodeAt(0), 0));
  const supList = suppliers.all().filter((s) => s.status === "aktif");
  const base = Number(part.lastBuyPrice) || 50_000;
  const items = Array.from({ length: 5 }, (_, i) => {
    const sup = supList[(part.code.length + i) % supList.length]!;
    const daysAgo = (i + 1) * 38;
    const drift = faker.number.float({ min: 0.9, max: 1.08, fractionDigits: 2 });
    return {
      date: new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 10),
      vendorName: sup.name,
      poNumber: `PO/2026/${String(5 + i).padStart(2, "0")}/${String(40 + i).padStart(4, "0")}`,
      unitPrice: String(Math.round((base * drift) / 1000) * 1000),
      qty: String(20 + i * 10),
    };
  });
  const prices = items.map((i) => Number(i.unitPrice));
  return {
    items,
    min: String(Math.min(...prices)),
    max: String(Math.max(...prices)),
    avg12m: String(Math.round(prices.reduce((n, p) => n + p, 0) / prices.length)),
  };
}

/** Reservasi stok per project — deterministik; sebagian part punya cadangan, sebagian kosong. */
function buildReservations(part: PartRow) {
  const has = part.code.split("").reduce((n, c) => n + c.charCodeAt(0), 0) % 3 === 0;
  if (!has) return { items: [], totalReserved: "0" };
  faker.seed(part.code.length * 977);
  const count = faker.number.int({ min: 1, max: 3 });
  const items = Array.from({ length: count }, (_, i) => ({
    projectNumber: `SO/2026/10/${String(70 + i).padStart(4, "0")}`,
    qty: String(faker.number.int({ min: 2, max: 30 })),
    reservedAt: new Date(Date.now() - (i + 1) * 5 * 86_400_000).toISOString(),
  }));
  return { items, totalReserved: String(items.reduce((n, x) => n + Number(x.qty), 0)) };
}
