/**
 * Seed Purchase (009): request dari PPIC (kekurangan MRP) & cabang, penawaran vendor, PO, goods receipt.
 * Merujuk supplier & part master nyata; AP menaut ke PO yang ditutup.
 */
import { faker } from "@faker-js/faker/locale/id_ID";
import { branches, BRANCH_JAKARTA, BRANCH_MEDAN, BRANCH_SURABAYA } from "../master/branches.mock";
import { parts } from "../master/parts.mock";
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
    // Sebaran status sengaja dibuat kaya: cukup banyak `done` agar PO & Goods Receipt terisi.
    const status: PurchaseRequest["status"] =
      ri % 5 === 0 ? "waiting" : ri % 5 === 1 ? "on_process" : ri % 5 === 2 ? "negotiation" : "done";    requests.push({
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

  // Request manual (dibuat Purchasing): menambah variasi data pembelian & PO.
  const manualSeeds: { title: string; qty: string; status: PurchaseRequest["status"]; seller?: string }[] = [
    { title: "Baut & mur HTB batch perawatan", qty: "200", status: "done" },
    { title: "Belt PVC hijau 2 mm (stok cabang)", qty: "60", status: "done" },
    { title: "Bearing UCP 205 restock gudang pusat", qty: "24", status: "done" },
    { title: "Cat powder RAL 7035 untuk finishing", qty: "80", status: "on_process" },
    { title: "Motor 3 phase 5.5 kW proyek Surabaya", qty: "6", status: "negotiation" },
  ];
  manualSeeds.forEach((seedItem, mi) => {
    const active = parts.all().filter((p) => p.status === "aktif");
    // Ambil 2 part berbeda per request manual (indeks aman untuk jumlah part yang ada).
    const picks = [active[(mi * 3) % active.length]!, active[(mi * 3 + 1) % active.length]!];
    const lines: PurchaseLine[] = picks.map((p) => ({
      id: `plm-${mi}-${p.id}`,
      partCode: p.code,
      partName: p.name,
      uom: p.uomId,
      qty: seedItem.qty,
      unitPrice: p.lastBuyPrice,
      total: money(Number(p.lastBuyPrice) * Number(seedItem.qty)),
    }));
    if (!lines.length) return;
    const vendors = faker.helpers.arrayElements(supList, 3);
    const quotes: VendorQuote[] = vendors.map((v, vi) => {
      const factor = 1 + vi * 0.04;
      return {
        vendorId: v.id,
        vendorName: v.name,
        unitPrice: money(Number(lines[0]!.unitPrice) * factor),
        totalPrice: money(lines.reduce((n, l) => n + Number(l.qty) * Number(l.unitPrice) * factor, 0)),
        leadTimeDays: v.leadTimeDays,
        paymentTermDays: v.paymentTermDays,
        isCheapest: vi === 0,
        isFastest: vi === vendors.length - 1,
      };
    });
    requests.push({
      id: `pr-manual-${mi + 1}`,
      number: `PR/2026/10/${String(60 + mi).padStart(4, "0")}`,
      origin: "manual",
      originLabel: seedItem.title,
      destinationLabel: branchName(BRANCH_JAKARTA),
      destinationBranchId: BRANCH_JAKARTA,
      neededBy: new Date(Date.now() + (9 + mi) * 86_400_000).toISOString().slice(0, 10),
      status: seedItem.status,
      lines,
      quotes,
      priceHistory: buildHistory(lines[0]!.partCode),
      recommendedVendorId: vendors[0]?.id,
    });
  });
  // PO dari request berstatus done.
  const orders: PurchaseOrder[] = [];
  const receipts: GoodsReceipt[] = [];
  requests
    .filter((r) => r.status === "done" && r.quotes.length)
    .forEach((r, i) => {
      const vendor = r.quotes.find((q) => q.vendorId === r.recommendedVendorId) ?? r.quotes[0]!;
      // Sebaran status PO: draft, menunggu approval, terkirim, diterima sebagian, dan ditutup.
      const status: PurchaseOrder["status"] = (
        ["waiting_approval", "sent", "partial", "received", "approved", "closed", "sent", "partial"] as const
      )[i % 8]!;
      const po: PurchaseOrder = {
        id: `po-${i + 1}`,
        number: `PO/2026/10/${String(88 + i).padStart(4, "0")}`,
        vendorName: vendor.vendorName,
        status,
        paymentTermDays: vendor.paymentTermDays,
        orderDate: new Date(Date.now() - (20 - i) * 86_400_000).toISOString().slice(0, 10),
        expectedDate: new Date(Date.now() + (5 + i) * 86_400_000).toISOString().slice(0, 10),
        destinationLabel: r.destinationLabel,
        destinationBranchId: r.destinationBranchId,
        total: money(r.lines.reduce((n, l) => n + Number(l.total), 0)),
        lines: r.lines,
        vendor: (() => {
          const sup = suppliers.all().find((x) => x.name === vendor.vendorName);
          return sup
            ? { address: sup.address, city: sup.city, phone: sup.phone, email: sup.email, contactName: sup.contactName, npwp: sup.npwp, paymentTermDays: sup.paymentTermDays }
            : undefined;
        })(),
        dueDate: new Date(Date.now() - (20 - i) * 86_400_000 + 30 * 86_400_000).toISOString().slice(0, 10),
      };
      orders.push(po);
      // Seed selalu menyediakan PO yang bisa dikirim & ditutup untuk menguji siklus PO.
      if (status === "partial" || status === "received" || status === "closed") {
        const grLines = po.lines.map((l, li) => ({
          id: `grl-seed-${i}-${li}`,
          partCode: l.partCode,
          partName: l.partName,
          ordered: l.qty,
          received: l.qty,
          reject: "0",
        }));
        receipts.push({
          id: `gr-seed-${i + 1}`,
          number: `GR/2026/09/${String(50 + i).padStart(4, "0")}`,
          poId: po.id,
          poNumber: po.number,
          vendorName: po.vendorName,
          destinationBranchId: po.destinationBranchId,
          receivedAt: new Date(Date.now() - (3 + i) * 86_400_000).toISOString().slice(0, 10),
          status: "approved",
          condition: conditionOf(grLines),
          sender: "Ekspedisi vendor",
          documents: [{ name: "surat-jalan-vendor.pdf", size: 174_080, type: "application/pdf" }],
          recordedBy: "Warehouse",
          decidedBy: "Purchasing",
          lines: grLines,
        });
      }
      if (status === "partial" || status === "closed") {
        const grLines2 = po.lines.map((l, li) => ({
          id: `grl-${i}-${li}`,
          partCode: l.partCode,
          partName: l.partName,
          ordered: l.qty,
          received: status === "closed" ? l.qty : String(Math.floor(Number(l.qty) / 2)),
          // Barang reject nyata: baris pertama pada penerimaan sebagian/penuh.
          reject: li === 0 ? (status === "closed" ? "2" : "1") : "0",
        }));
        receipts.push({
          id: `gr-${i + 1}`,
          number: `GR/2026/10/${String(30 + i).padStart(4, "0")}`,
          poId: po.id,
          poNumber: po.number,
          vendorName: po.vendorName,
          destinationBranchId: po.destinationBranchId,
          receivedAt: new Date(Date.now() - (5 - i) * 86_400_000).toISOString().slice(0, 10),
          status: "approved",
          condition: conditionOf(grLines2),
          sender: "Ekspedisi vendor",
          documents: [{ name: "surat-jalan-vendor.pdf", size: 174_080, type: "application/pdf" }],
          recordedBy: "Warehouse",
          decidedBy: "Purchasing",
          lines: grLines2,
        });
      }
    });

  // Contoh Goods Receipt yang selalu ada: supaya alur retur reject ke vendor punya data.
  if (!receipts.length) {
    const po = orders[0];
    if (po) {
      receipts.push({
        id: "gr-1",
        number: "GR/2026/10/0001",
        poId: po.id,
        poNumber: po.number,
        vendorName: po.vendorName,
        destinationBranchId: po.destinationBranchId,
        receivedAt: new Date(Date.now() - 6 * 86_400_000).toISOString().slice(0, 10),
        status: "approved",
        condition: "shortage",
        sender: "Ekspedisi vendor",
        documents: [{ name: "surat-jalan-vendor.pdf", size: 174_080, type: "application/pdf" }],
        recordedBy: "Warehouse",
        decidedBy: "Purchasing",
        lines: po.lines.map((l, li) => ({
          id: `grl-0-${li}`,
          partCode: l.partCode,
          partName: l.partName,
          ordered: l.qty,
          received: String(Math.max(0, Math.floor(Number(l.qty) / 2))),
          reject: li === 0 ? "2" : "0",
        })),
      });
    }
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
