/**
 * Quotation & price request demo, 6 bulan terakhir, 4 penjual. Deterministik. Nomor diterbitkan
 * berurutan menurut tanggal lewat penomoran Settings, jadi quotation baru melanjutkan urutannya.
 */
import { faker } from "@faker-js/faker/locale/id_ID";
import type { Say } from "@ozwals/mock-server";
import { BRANCH_JAKARTA, BRANCH_MEDAN, BRANCH_SURABAYA } from "../master/branches.mock";
import { parts, services } from "../master/parts.mock";
import { customers } from "../master/partners.mock";
import { materials } from "../master/references.mock";
import { users } from "../master/users.mock";
import { issueNumber } from "../settings.mock";
import { addDays, normalizeLines, withTotals, type Activity, type LineInput, type PriceRequestRow, type QuotationRow, type QuotationStatus, type Snapshot } from "./core";

export type SalesSeed = { quotations: QuotationRow[]; priceRequests: PriceRequestRow[] };

const s: Say = (id) => id;
const LOST_REASONS = ["price", "lead_time", "competitor", "cancelled"];

export function buildSalesSeed(): SalesSeed {
  faker.seed(61);
  const today = new Date();
  today.setHours(9, 0, 0, 0);
  const dayAt = (offset: number, hour = 9) => {
    const d = new Date(today);
    d.setDate(d.getDate() + offset);
    d.setHours(hour, faker.number.int({ min: 0, max: 59 }), 0, 0);
    return d;
  };
  const sellers = [
    { id: "u-sales", branchId: BRANCH_JAKARTA, weight: 4 },
    { id: "u-sales2", branchId: BRANCH_SURABAYA, weight: 3 },
    { id: "u-sales3", branchId: BRANCH_MEDAN, weight: 2 },
    { id: "u-salesmgr", branchId: BRANCH_JAKARTA, weight: 1 },
  ];
  const nameOf = (id: string) => users.find(id)?.name ?? id;
  const custList = customers.all().filter((c) => c.status === "aktif");
  const sellable = parts.all().filter((p) => p.status === "aktif" && p.sellPrice);
  const svcList = services.all();
  const quotations: QuotationRow[] = [];
  const priceRequests: PriceRequestRow[] = [];

  const act = (at: Date, userId: string, action: string, note?: string): Activity => ({ at: at.toISOString(), userId, userName: nameOf(userId), action, note });

  function makeLines(): LineInput[] {
    const ls: LineInput[] = faker.helpers.arrayElements(sellable, { min: 2, max: 5 }).map((p) => ({ type: "part", refId: p.id, qty: String(faker.number.int({ min: 1, max: 12 })) }));
    if (faker.datatype.boolean({ probability: 0.6 })) ls.push(...faker.helpers.arrayElements(svcList, { min: 1, max: 2 }).map((sv) => ({ type: "service" as const, refId: sv.id, qty: String(faker.number.int({ min: 1, max: 4 })) })));
    if (faker.datatype.boolean({ probability: 0.2 })) ls.push({ type: "custom", name: "Modifikasi bracket sesuai gambar", uom: "SET", qty: "1", unitPrice: String(faker.number.int({ min: 5, max: 40 }) * 100_000) });
    return ls;
  }

  // 30 quotation, tanggal menyebar 6 bulan, diurutkan supaya nomor berurutan.
  const plans = Array.from({ length: 30 }, () => faker.number.int({ min: 1, max: 180 })).sort((a, b) => b - a);
  plans.forEach((ago, i) => {
    const seller = faker.helpers.weightedArrayElement(sellers.map((x) => ({ value: x, weight: x.weight })));
    const created = dayAt(-ago);
    const cust = faker.helpers.arrayElement(custList);
    const discountPct = faker.helpers.arrayElement(["0", "0", "2", "3", "5"]);
    const ppn = faker.datatype.boolean({ probability: 0.85 });
    const { lines: raw } = normalizeLines(makeLines(), s);
    const { lines, totals } = withTotals(raw, discountPct, ppn);
    const terms = { paymentDays: cust.paymentTermDays || 30, validityDays: 30, indent: "2–4 minggu", workDuration: "7 hari kerja" };
    let status: QuotationStatus;
    if (ago > 60) status = faker.helpers.weightedArrayElement([{ value: "won" as const, weight: 5 }, { value: "lost" as const, weight: 3 }, { value: "negotiation" as const, weight: 1 }]);
    else if (ago > 14) status = faker.helpers.weightedArrayElement([{ value: "won" as const, weight: 3 }, { value: "lost" as const, weight: 1 }, { value: "negotiation" as const, weight: 3 }, { value: "created" as const, weight: 1 }]);
    else status = faker.helpers.weightedArrayElement([{ value: "draft" as const, weight: 2 }, { value: "created" as const, weight: 2 }, { value: "negotiation" as const, weight: 3 }]);

    const activity: Activity[] = [act(created, seller.id, "created")];
    const revisions: Snapshot[] = [];
    let revision = 0;
    let sentAt: string | undefined;
    if (status !== "draft" && status !== "created") {
      const sent = dayAt(-ago + 1, 10);
      sentAt = sent.toISOString();
      activity.push(act(sent, seller.id, "sent"));
      // Sebagian negosiasi punya revisi.
      if (faker.datatype.boolean({ probability: 0.4 })) {
        revisions.push({ revision: 0, savedAt: sent.toISOString(), userName: nameOf(seller.id), lines, discountPct, ppn, totals, terms });
        revision = 1;
        activity.push(act(dayAt(-ago + 4, 11), seller.id, "revised", "R1"));
      }
    }
    // Revisi memberi diskon tambahan kecil.
    const finalDiscount = revision ? String(Math.min(5, Number(discountPct) + 2)) : discountPct;
    const final = withTotals(lines, finalDiscount, ppn);
    const row: QuotationRow = {
      id: `qt-seed-${i + 1}`,
      number: "",
      revision,
      kind: "customer",
      status,
      customerId: cust.id,
      branchId: seller.branchId,
      salesId: seller.id,
      salesName: nameOf(seller.id),
      date: created.toISOString().slice(0, 10),
      validUntil: addDays(created.toISOString(), terms.validityDays),
      lines: final.lines,
      discountPct: finalDiscount,
      ppn,
      totals: final.totals,
      terms,
      revisions,
      activity,
      sentAt,
      createdAt: created.toISOString(),
      updatedAt: created.toISOString(),
    };
    if (status === "won") {
      const at = dayAt(-ago + faker.number.int({ min: 5, max: 20 }), 14);
      row.po = { number: `PO-${cust.code.replace("CUST-", "")}/${faker.number.int({ min: 100, max: 999 })}`, date: at.toISOString().slice(0, 10), fileName: `PO-${cust.code}.pdf` };
      row.activity.push(act(at, seller.id, "won", row.po.number));
      row.updatedAt = at.toISOString();
    }
    if (status === "lost") {
      const at = dayAt(-ago + faker.number.int({ min: 5, max: 25 }), 15);
      row.lost = { reason: faker.helpers.arrayElement(LOST_REASONS), note: faker.helpers.arrayElement(["Customer memilih vendor lokal", "Anggaran ditunda ke tahun depan", "Harga kompetitor lebih rendah ±7%", undefined]) };
      row.activity.push(act(at, seller.id, "lost", row.lost.note));
      row.updatedAt = at.toISOString();
    }
    quotations.push(row);
  });

  // Satu menunggu approval: diskon 8% oleh Sales.
  {
    const created = dayAt(-1, 13);
    const cust = custList[3]!;
    const { lines: raw } = normalizeLines(sellable.slice(8, 12).map((p) => ({ type: "part" as const, refId: p.id, qty: "6" })), s);
    const { lines, totals } = withTotals(raw, "8", true);
    quotations.push({
      id: "qt-seed-approval", number: "", revision: 0, kind: "customer", status: "waiting_approval", customerId: cust.id, branchId: BRANCH_JAKARTA,
      salesId: "u-sales", salesName: nameOf("u-sales"), date: created.toISOString().slice(0, 10), validUntil: addDays(created.toISOString(), 30), lines, discountPct: "8", ppn: true, totals,
      terms: { paymentDays: 30, validityDays: 30, indent: "2–4 minggu", workDuration: "7 hari kerja" },
      approval: { requestedAt: created.toISOString(), requestedBy: nameOf("u-sales") }, revisions: [],
      activity: [act(created, "u-sales", "created"), act(created, "u-sales", "approvalRequested", "8%")], createdAt: created.toISOString(), updatedAt: created.toISOString(),
    });
  }

  // Price request.
  const mats = materials.all().filter((m) => m.code !== "NA");
  const reqs: { title: string; qty: string; status: PriceRequestRow["status"]; ago: number; price?: string; lead?: number }[] = [
    { title: "Rangka conveyor custom 12 m + support kaki", qty: "2", status: "estimation_on_process", ago: 2 },
    { title: "Hopper stainless 3 m³ dengan vibrator", qty: "1", status: "estimation_on_process", ago: 1 },
    { title: "Chute transfer liner UHMW", qty: "4", status: "estimated", ago: 9, price: "18750000", lead: 21 },
    { title: "Bucket elevator 15 m kapasitas 30 tph", qty: "1", status: "estimated", ago: 6, price: "485000000", lead: 45 },
    { title: "Screw conveyor Ø300 x 6 m", qty: "3", status: "quoted", ago: 20, price: "72500000", lead: 30 },
  ];
  reqs.sort((a, b) => b.ago - a.ago).forEach((r, i) => {
    const created = dayAt(-r.ago, 10);
    const cust = custList[(i * 5 + 2) % custList.length]!;
    const seller = sellers[i % 3]!;
    const row: PriceRequestRow = {
      id: `prq-seed-${i + 1}`,
      number: issueNumber("priceRequest", "", created)!,
      customerId: cust.id,
      title: r.title,
      qty: r.qty,
      materialId: faker.helpers.arrayElement(mats).id,
      files: [{ name: `${r.title.split(" ")[0]!.toLowerCase()}-rev0.dwg`, size: 1_284_000, type: "application/acad" }, { name: "foto-lokasi.jpg", size: 842_000, type: "image/jpeg" }],
      note: "Mohon estimasi termasuk pengecatan dan pemasangan.",
      status: r.status,
      salesId: seller.id,
      salesName: nameOf(seller.id),
      createdAt: created.toISOString(),
    };
    if (r.price) row.estimate = { unitPrice: r.price, leadTimeDays: r.lead!, note: "HPP + margin 25%", by: nameOf("u-engmgr"), at: dayAt(-r.ago + 3, 15).toISOString() };
    if (r.status === "quoted") {
      const at = dayAt(-r.ago + 4, 11);
      const { lines, totals } = withTotals(normalizeLines([{ type: "item", name: r.title, uom: "UNIT", qty: r.qty }], s, row.estimate!.unitPrice).lines, "0", true);
      const q: QuotationRow = {
        id: "qt-seed-eng", number: "", revision: 0, kind: "engineering", status: "negotiation", customerId: cust.id, branchId: seller.branchId, salesId: seller.id,
        salesName: nameOf(seller.id), date: at.toISOString().slice(0, 10), validUntil: addDays(at.toISOString(), 30), lines, discountPct: "0", ppn: true, totals,
        terms: { paymentDays: 30, validityDays: 30, minOrder: `${r.qty} unit`, deliveryTime: `${r.lead} hari setelah PO` }, priceRequestId: row.id, sentAt: at.toISOString(), revisions: [],
        activity: [act(at, seller.id, "created"), act(at, seller.id, "sent")], createdAt: at.toISOString(), updatedAt: at.toISOString(),
      };
      quotations.push(q);
      row.quotationId = q.id;
    }
    priceRequests.push(row);
  });

  // Nomor diterbitkan terakhir, berurutan menurut tanggal (urutan reset per bulan).
  [...quotations].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).forEach((q) => (q.number = issueNumber("quotation", "", new Date(q.createdAt))!));
  return { quotations, priceRequests };
}
