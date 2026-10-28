/**
 * Seed Purchase (009): request dari PPIC (kekurangan MRP) & cabang, penawaran vendor, PO, goods receipt.
 * Merujuk supplier & part master nyata; AP menaut ke PO yang ditutup.
 */
import { faker } from "@faker-js/faker/locale/id_ID";
import { branches, BRANCH_JAKARTA, BRANCH_MEDAN, BRANCH_SURABAYA } from "../master/branches.mock";
import { parts } from "../master/parts.mock";
import { uoms } from "../master/references.mock";
import { suppliers } from "../master/partners.mock";
import { buildPpicSeed, type ErpPpicSeed } from "./ppic";
import { conditionOf } from "@/features/purchase/purchase.api";
import type {
  GoodsReceipt,
  PurchaseLine,
  PurchaseOrder,
  PurchaseRequest,
  VendorQuote,
} from "@/features/purchase/purchase.api";

export type ErpPurchaseSeed = {
  requests: PurchaseRequest[];
  orders: PurchaseOrder[];
  receipts: GoodsReceipt[];
};

const money = (n: number) => String(Math.round(n));
/** `uomId` → kode UOM ("uom-1" → "PCS") supaya dokumen menampilkan satuan, bukan id master. */
const uomCode = (uomId: string | undefined) => uoms.all().find((u) => u.id === uomId)?.code ?? uomId ?? "";
const branchName = (id: string) => branches.find(id)?.name ?? id;

export function buildPurchaseSeed(ppic: ErpPpicSeed = buildPpicSeed()): ErpPurchaseSeed {
  faker.seed(901);
  const supList = suppliers.all().filter((s) => s.status === "aktif");
  const requests: PurchaseRequest[] = [];

  // Request dari PPIC: satu baris kekurangan per Order Request.
  ppic.requests.forEach((r, ri) => {
    const shorts = r.bom.filter((l) => l.type === "buy" && Number(l.shortage) > 0).slice(0, 3);
    if (!shorts.length) return;
    const lines: PurchaseLine[] = shorts.map((s, li) => {
      const p = parts.all().find((x) => x.code === s.code);
      const price = p?.lastBuyPrice ?? "50000";
      return {
        id: `pl-${ri}-${li}`,
        partCode: s.code,
        partName: s.name,
        uom: s.uom,
        qty: s.shortage,
        unitPrice: price,
        total: money(Number(s.shortage) * Number(price)),
      };
    });
    const vendors = faker.helpers.arrayElements(supList, 3);
    const quotes: VendorQuote[] = vendors.map((v) => {
      const base = Number(lines[0]!.unitPrice) * faker.number.float({ min: 0.92, max: 1.1 });
      const total = lines.reduce((n, l) => n + Number(l.qty) * base, 0);
      return {
        vendorId: v.id,
        vendorName: v.name,
        unitPrice: money(base),
        totalPrice: money(total),
        leadTimeDays: v.leadTimeDays,
        paymentTermDays: v.paymentTermDays,
        isCheapest: false,
        isFastest: false,
      };
    });
    if (quotes.length) {
      const cheapest = quotes.reduce((a, b) =>
        Number(b.totalPrice) < Number(a.totalPrice) ? b : a,
      );
      const fastest = quotes.reduce((a, b) => (b.leadTimeDays < a.leadTimeDays ? b : a));
      cheapest.isCheapest = true;
      fastest.isFastest = true;
    }
    const status: PurchaseRequest["status"] =
      ri % 4 === 0
        ? "waiting"
        : ri % 4 === 1
          ? "on_process"
          : ri % 4 === 2
            ? "negotiation"
            : "done";
    requests.push({
      id: `pr-${ri + 1}`,
      number: `PR/2026/10/${String(12 + ri).padStart(4, "0")}`,
      origin: "ppic",
      originLabel: `${r.number} · ${r.productName}`,
      destinationLabel: branchName(BRANCH_JAKARTA),
      destinationBranchId: BRANCH_JAKARTA,
      neededBy: r.dueDate,
      status,
      lines,
      quotes: status === "waiting" ? [] : quotes,
      priceHistory: buildHistory(lines[0]!.partCode),
      recommendedVendorId: quotes[1]?.vendorId,
    });
  });

  // Request dari cabang (Surabaya & Medan).
  [BRANCH_SURABAYA, BRANCH_MEDAN].forEach((branchId, bi) => {
    const goods = parts
      .all()
      .filter((p) => p.status === "aktif" && p.sellPrice)
      .slice(bi * 5, bi * 5 + 3);
    const lines: PurchaseLine[] = goods.map((p, li) => ({
      id: `plb-${bi}-${li}`,
      partCode: p.code,
      partName: p.name,
      uom: p.uomId,
      qty: String(faker.number.int({ min: 10, max: 40 })),
      unitPrice: p.lastBuyPrice,
      total: money(Number(p.lastBuyPrice) * 20),
    }));
    const vendors = faker.helpers.arrayElements(supList, 2);
    requests.push({
      id: `pr-branch-${bi + 1}`,
      number: `PR/2026/10/${String(40 + bi).padStart(4, "0")}`,
      origin: "branch",
      originLabel: `Gudang ${branchName(branchId)}`,
      destinationLabel: `Gudang Cabang ${branchName(branchId)}`,
      destinationBranchId: branchId,
      neededBy: new Date(Date.now() + (7 + bi * 3) * 86_400_000).toISOString().slice(0, 10),
      status: "on_process",
      lines,
      quotes: vendors.map((v) => ({
        vendorId: v.id,
        vendorName: v.name,
        unitPrice: lines[0]!.unitPrice,
        totalPrice: money(Number(lines[0]!.unitPrice) * 30),
        leadTimeDays: v.leadTimeDays,
        paymentTermDays: v.paymentTermDays,
        isCheapest: false,
        isFastest: false,
      })),
      priceHistory: buildHistory(lines[0]!.partCode),
    });
  });

  // PO dari request berstatus done.
  const orders: PurchaseOrder[] = [];
  const receipts: GoodsReceipt[] = [];
  requests
    .filter((r) => r.status === "done" && r.quotes.length)
    .forEach((r, i) => {
      const vendor = r.quotes.find((q) => q.vendorId === r.recommendedVendorId) ?? r.quotes[0]!;
      const status: PurchaseOrder["status"] = (
        ["waiting_approval", "sent", "partial", "closed"] as const
      )[i % 4]!;
      const po: PurchaseOrder = {
        id: `po-${i + 1}`,
        number: `PO/2026/10/${String(88 + i).padStart(4, "0")}`,
        vendorName: vendor.vendorName,
        status,
        orderDate: new Date(Date.now() - (20 - i) * 86_400_000).toISOString().slice(0, 10),
        expectedDate: new Date(Date.now() + (5 + i) * 86_400_000).toISOString().slice(0, 10),
        destinationLabel: r.destinationLabel,
        destinationBranchId: r.destinationBranchId,
        paymentTermDays: vendor.paymentTermDays,
        total: money(r.lines.reduce((n, l) => n + Number(l.total), 0)),
        lines: r.lines,
      };
      orders.push(po);
      // Seed GR (012): satu GR yang sudah disetujui per PO partial/closed. Qty baik = separuh (partial) atau penuh.
      if (status === "partial" || status === "closed") {
        receipts.push({
          id: `gr-${i + 1}`,
          number: `GR/2026/10/${String(30 + i).padStart(4, "0")}`,
          poId: po.id,
          poNumber: po.number,
          vendorName: po.vendorName,
          destinationBranchId: po.destinationBranchId,
          receivedAt: new Date(Date.now() - (5 - i) * 86_400_000).toISOString().slice(0, 10),
          status: "approved",
          condition: status === "closed" ? "reject" : "shortage",
          sender: "Ekspedisi vendor",
          documents: [{ name: "surat-jalan-vendor.pdf", size: 174_080, type: "application/pdf" }],
          recordedBy: "Warehouse",
          decidedBy: "Purchasing",
          lines: po.lines.map((l, li) => ({
            id: `grl-${i}-${li}`,
            partCode: l.partCode,
            partName: l.partName,
            ordered: l.qty,
            received: status === "closed" ? l.qty : String(Math.floor(Number(l.qty) / 2)),
            reject: status === "closed" && li === 0 ? "1" : "0",
          })),
        });
      }
    });

  // Data demo alur 012 — deterministik, TIDAK bergantung pada MRP/PPIC (yang bisa menghasilkan
  // nol PO). PO dibagi per cabang agar Warehouse cabang melihat PO-nya sendiri.
  const demoParts = parts.all().filter((p) => p.status === "aktif" && p.sellPrice).slice(0, 2);
  const demoSup = supList.slice(0, 4);
  if (demoParts.length >= 2 && demoSup.length >= 4) {
    const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
    const mkPo = (n: number, branchId: string, status: PurchaseOrder["status"], sup: (typeof demoSup)[number], ago: number): PurchaseOrder => {
      const lines: PurchaseLine[] = demoParts.map((p, li) => {
        const qty = String(10 * (li + 1));
        const price = p.lastBuyPrice || "50000";
        return { id: `pld-${n}-${li}`, partCode: p.code, partName: p.name, uom: uomCode(p.uomId), qty, unitPrice: price, total: money(Number(qty) * Number(price)) };
      });
      const po: PurchaseOrder = {
        id: `po-demo-${n}`,
        number: `PO/2026/10/${String(200 + n).padStart(4, "0")}`,
        vendorName: sup.name,
        status,
        orderDate: day(-ago),
        expectedDate: day(7),
        destinationLabel: `Gudang ${branchName(branchId)}`,
        destinationBranchId: branchId,
        paymentTermDays: sup.paymentTermDays,
        total: money(lines.reduce((s, l) => s + Number(l.total), 0)),
        lines,
      };
      orders.push(po);
      return po;
    };
    /** GR per PO. `good` = qty baik per baris; baris pertama bisa punya reject. */
    const mkGr = (n: number, po: PurchaseOrder, status: GoodsReceipt["status"], ago: number, good: (qty: string) => string, withReject: boolean, recordedBy: string, sender: string) => {
      const gr: GoodsReceipt = {
        id: `gr-demo-${n}`,
        number: `GR/2026/10/${String(100 + n).padStart(4, "0")}`,
        poId: po.id,
        poNumber: po.number,
        vendorName: po.vendorName,
        destinationBranchId: po.destinationBranchId,
        receivedAt: day(-ago),
        status,
        condition: "complete",
        sender: sender,
        documents: withReject
          ? [{ name: "surat-jalan-vendor.pdf", size: 184_320, type: "application/pdf" }, { name: "foto-barang-reject.jpg", size: 412_800, type: "image/jpeg" }]
          : [{ name: "surat-jalan-vendor.pdf", size: 163_840, type: "application/pdf" }],
        recordedBy,
        decidedBy: status === "pending" ? undefined : "Dewi Anggraini",
        lines: po.lines.map((l, li) => ({
          id: `grld-${n}-${li}`,
          partCode: l.partCode,
          partName: l.partName,
          ordered: l.qty,
          received: good(l.qty),
          reject: withReject && li === 0 ? "1" : "0",
          rejectReason: withReject && li === 0 ? "Kemasan rusak" : undefined,
        })),
      };
      // Hasil dihitung dari qty, bukan ditulis tangan.
      gr.condition = conditionOf(gr.lines);
      receipts.push(gr);
      return gr;
    };

    // Surabaya: PO terkirim (sudah ada GR menunggu keputusan) + PO terkirim yang belum dicatat.
    const poSby1 = mkPo(1, BRANCH_SURABAYA, "sent", demoSup[0]!, 3);
    mkGr(1, poSby1, "pending", 1, (q) => String(Number(q) - 1), true, "Putri Rahayu", "Budi Santoso · truk B 9123 KL");
    mkPo(2, BRANCH_SURABAYA, "sent", demoSup[1]!, 2);
    // Jakarta: GR menunggu keputusan.
    const poJkt = mkPo(3, BRANCH_JAKARTA, "sent", demoSup[2]!, 4);
    mkGr(2, poJkt, "pending", 2, (q) => q, false, "Agus Santoso", "JNE Trucking · resi 7781023");
    // Medan: sebagian sudah disetujui → AP menunggu invoice.
    const poMdn = mkPo(4, BRANCH_MEDAN, "partial", demoSup[3]!, 10);
    mkGr(3, poMdn, "approved", 6, (q) => String(Number(q) / 2), false, "Rizky Ramadhan", "Siti Aminah · truk BK 4471 XY");
    // Surabaya: menunggu approval PO (hanya tampil di daftar PO).
    mkPo(5, BRANCH_SURABAYA, "waiting_approval", demoSup[0]!, 1);
  }

  return { requests, orders, receipts };
}

function buildHistory(
  partCode: string,
): { date: string; vendorName: string; poNumber: string; unitPrice: string; qty: string }[] {
  const supList = suppliers.all().filter((s) => s.status === "aktif");
  return Array.from({ length: 4 }, (_, i) => {
    const v = supList[(partCode.length + i) % supList.length]!;
    return {
      date: new Date(Date.now() - (i + 1) * 45 * 86_400_000).toISOString().slice(0, 10),
      vendorName: v.name,
      poNumber: `PO/2026/${String(5 + i).padStart(2, "0")}/${String(40 + i).padStart(4, "0")}`,
      unitPrice: money(50_000 + i * 3_500),
      qty: String(20 + i * 10),
    };
  });
}
