/**
 * Quotation & price request demo, 6 bulan terakhir, 4 penjual. Deterministik. Nomor diterbitkan
 * berurutan menurut tanggal lewat penomoran Settings, jadi quotation baru melanjutkan urutannya.
 */
import { faker } from "@faker-js/faker/locale/id_ID";
import type { Say } from "@ozwals/mock-server";
import { compareDecimal, computeEstimate, roundDecimal, type EstimateInput } from "@ozwals/utils";
import { BRANCH_JAKARTA, BRANCH_MEDAN, BRANCH_SURABAYA, branches } from "../master/branches.mock";
import { parts, services } from "../master/parts.mock";
import { getSetting } from "../settings.mock";
import { customers, suppliers } from "../master/partners.mock";
import { categories, materials } from "../master/references.mock";
import { users } from "../master/users.mock";
import { issueNumber } from "../settings.mock";
import { post, qtyOf, transfers } from "../inventory/state";
import { isPhysical, orderFromQuotation, type DeliveryRow, type SalesOrderRow, type SalesReturnRow } from "./orders";
import { addDays, normalizeLines, withTotals, type Activity, type Estimate, type LineInput, type PriceRequestRow, type QuotationRow, type QuotationStatus, type Snapshot } from "./core";

export type SalesSeed = { quotations: QuotationRow[]; priceRequests: PriceRequestRow[]; orders: SalesOrderRow[]; deliveries: DeliveryRow[]; returns: SalesReturnRow[] };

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

  {
    const created = dayAt(0, 9);
    const cust = custList[7]!;
    const { lines: raw } = normalizeLines(sellable.slice(20, 23).map((p) => ({ type: "part" as const, refId: p.id, qty: "4" })), s);
    const { lines, totals } = withTotals(raw, "10", true);
    quotations.push({
      id: "qt-seed-approval-sby", number: "", revision: 0, kind: "customer", status: "waiting_approval", customerId: cust.id, branchId: BRANCH_SURABAYA,
      salesId: "u-sales2", salesName: nameOf("u-sales2"), date: created.toISOString().slice(0, 10), validUntil: addDays(created.toISOString(), 30), lines, discountPct: "10", ppn: true, totals,
      terms: { paymentDays: 30, validityDays: 30, indent: "3 minggu", workDuration: "5 hari kerja" },
      approval: { requestedAt: created.toISOString(), requestedBy: nameOf("u-sales2") }, revisions: [],
      activity: [act(created, "u-sales2", "created"), act(created, "u-sales2", "approvalRequested", "10%")], createdAt: created.toISOString(), updatedAt: created.toISOString(),
    });
  }

  // Price request + estimasi Engineering (006).
  const mats = materials.all().filter((m) => m.code !== "NA");
  const engParts = parts.all().filter((p) => ["PLAT", "FASTENER", "BEARING", "MOTOR", "ROLLER"].includes(categories.all().find((c) => c.id === p.categoryId)?.code ?? ""));
  const engSetting = getSetting<{ overheadPct: string; adminPct: string; depreciationPct: string; safetyPct: string; maintenancePct: string }>("engineering") ?? { overheadPct: "12", adminPct: "5", depreciationPct: "2", safetyPct: "2", maintenancePct: "3" };
  const priceOf = (partId: string) => parts.find(partId)?.avgPrice ?? "0";

  /** Bangun estimasi HPP wajar untuk sebuah job fabrikasi. */
  function buildEstimate(qty: string, scale: number, at: Date): Estimate {
    const material = faker.helpers.arrayElements(engParts, { min: 3, max: 6 }).map((p, i) => ({ id: `em-${i}`, partId: p.id, qty: String(faker.number.int({ min: 2, max: 20 }) * scale) }));
    const labor = [
      { id: "el-1", desc: "Fabrikasi & pengelasan", people: String(faker.number.int({ min: 2, max: 4 })), hours: String(faker.number.int({ min: 24, max: 80 })), rate: "45000" },
      { id: "el-2", desc: "Finishing & pengecatan", people: "2", hours: String(faker.number.int({ min: 8, max: 24 })), rate: "40000" },
    ];
    const consumable = [
      { id: "ec-1", desc: "Kawat las, gas, batu gerinda", amount: String(faker.number.int({ min: 5, max: 20 }) * 100_000) },
      { id: "ec-2", desc: "Cat & thinner", amount: String(faker.number.int({ min: 3, max: 12 }) * 100_000) },
    ];
    const input: EstimateInput = { material, labor, consumable, indirect: engSetting };
    const t = computeEstimate(input, qty, priceOf);
    return { material, labor, consumable, indirect: engSetting, drawings: [{ name: "gambar-teknik-rev0.dwg", size: 1_284_000, type: "application/acad" }], total1: t.total1, total2: t.total2, hpp: t.hpp, hppPerUnit: t.hppPerUnit, note: "Estimasi fabrikasi, termasuk pengecatan.", by: nameOf("u-engmgr"), at: at.toISOString() };
  }

  const reqs: { title: string; qty: string; status: PriceRequestRow["status"]; ago: number; scale: number; sell?: string }[] = [
    { title: "Rangka conveyor custom 12 m + support kaki", qty: "2", status: "requested", ago: 2, scale: 2 },
    { title: "Hopper stainless 3 m³ dengan vibrator", qty: "1", status: "on_process", ago: 4, scale: 3 },
    { title: "Modifikasi chute transfer + liner UHMW", qty: "4", status: "waiting_approval", ago: 3, scale: 1 },
    { title: "Chute transfer liner UHMW", qty: "4", status: "estimated", ago: 9, scale: 1 },
    { title: "Bucket elevator 15 m kapasitas 30 tph", qty: "1", status: "estimated", ago: 6, scale: 8 },
    { title: "Screw conveyor Ø300 x 6 m", qty: "3", status: "quoted", ago: 20, scale: 2, sell: "72500000" },
  ];
  reqs.sort((a, b) => b.ago - a.ago).forEach((r, i) => {
    const created = dayAt(-r.ago, 10);
    const cust = custList[(i * 5 + 2) % custList.length]!;
    const seller = sellers[i % 3]!;
    const row: PriceRequestRow = {
      id: `prq-seed-${i + 1}`,
      number: issueNumber("priceRequest", branches.find(seller.branchId)?.code ?? "", created)!,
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
    // HPP terisi mulai tahap on_process (sebagian), lengkap sejak waiting_approval.
    if (r.status !== "requested") row.estimate = buildEstimate(r.qty, r.scale, dayAt(-r.ago + 2, 15));
    if (r.status === "on_process") row.estimate!.consumable = []; // belum lengkap
    if (r.status === "quoted") {
      const at = dayAt(-r.ago + 4, 11);
      const sell = r.sell ?? row.estimate!.hppPerUnit;
      const { lines, totals } = withTotals(normalizeLines([{ type: "item", name: r.title, uom: "UNIT", qty: r.qty, unitPrice: sell }], s).lines, "0", true);
      const q: QuotationRow = {
        id: "qt-seed-eng", number: "", revision: 0, kind: "engineering", status: "won", customerId: cust.id, branchId: seller.branchId, salesId: seller.id,
        salesName: nameOf(seller.id), date: at.toISOString().slice(0, 10), validUntil: addDays(at.toISOString(), 30), lines, discountPct: "0", ppn: true, totals,
        terms: { paymentDays: 30, validityDays: 30, minOrder: `${r.qty} unit`, deliveryTime: "30 hari setelah PO" }, priceRequestId: row.id, sentAt: at.toISOString(), revisions: [],
        activity: [act(at, seller.id, "created"), act(at, seller.id, "sent")], createdAt: at.toISOString(), updatedAt: at.toISOString(),
      };
      const wonAt = dayAt(-r.ago + 8, 14);
      q.po = { number: `PO-${cust.code.replace("CUST-", "")}/ENG-${r.qty}`, date: wonAt.toISOString().slice(0, 10), fileName: `PO-${cust.code}-ENG.pdf` };
      q.activity.push(act(wonAt, seller.id, "won", q.po.number));
      q.updatedAt = wonAt.toISOString();
      quotations.push(q);
      row.quotationId = q.id;
    }
    priceRequests.push(row);
  });

  // Nomor diterbitkan terakhir, berurutan menurut tanggal (urutan reset per bulan).
  [...quotations].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).forEach((q) => (q.number = issueNumber("quotation", branches.find(q.branchId)?.code ?? "", new Date(q.createdAt))!));
  const { orders, deliveries, returns } = seedOrders(quotations, act);
  return { quotations, priceRequests, orders, deliveries, returns };
}

/**
 * SO untuk setiap quotation Won, lalu surat jalan & retur. Stok bergerak lewat `post()` gudang
 * (picking → SALES_OUT, retur diterima → RETURN_IN), jadi riwayat stok cocok dengan dokumen.
 */
function seedOrders(quotations: QuotationRow[], act: (at: Date, userId: string, action: string, note?: string) => Activity) {
  const orders: SalesOrderRow[] = [];
  const deliveries: DeliveryRow[] = [];
  const returns: SalesReturnRow[] = [];
  const code = (branchId: string) => branches.find(branchId)?.code ?? "";
  const whOf: Record<string, string> = { [BRANCH_JAKARTA]: "u-wh-jakarta", [BRANCH_SURABAYA]: "u-wh-surabaya", [BRANCH_MEDAN]: "u-wh-medan" };
  const nameOf = (id: string) => users.find(id)?.name ?? id;
  const shipTo = (customerId: string) => {
    const c = customers.find(customerId);
    return [c?.address, c?.city].filter(Boolean).join(", ");
  };

  /**
   * Seed hanya: bila stok cabang kurang untuk pengiriman lama, isi dulu lewat transfer dari pusat
   * (dokumen transfer sungguhan), dan bila pusat juga kurang, lewat pembelian di pusat — sama
   * seperti yang akan dilakukan gudang. Mengembalikan qty yang benar-benar tersedia.
   */
  const ensureStock = (partId: string, branchId: string, qty: string, at: Date) => {
    const short = Number(qty) - Number(qtyOf(partId, branchId, "stock"));
    if (short <= 0) return qty;
    const buyAt = new Date(at.getTime() - 3 * 86_400_000);
    const hqShort = short - (branchId === BRANCH_JAKARTA ? 0 : Number(qtyOf(partId, BRANCH_JAKARTA, "stock")));
    if (hqShort > 0) {
      const sup = suppliers.all()[0]!;
      const po = issueNumber("purchaseOrder", "", buyAt)!;
      post(
        { type: "PURCHASE_IN", branchId: BRANCH_JAKARTA, store: "stock", date: buyAt.toISOString(), number: issueNumber("stockMovement", "JKT", buyAt)!, refType: "purchaseOrder", refNumber: po, counterparty: { kind: "supplier", id: sup.id, name: sup.name }, lines: [{ partId, qty: String(hqShort + 5), unitCost: parts.find(partId)!.lastBuyPrice }] },
        { id: "u-wh-jakarta", name: nameOf("u-wh-jakarta") },
        (id) => id,
      );
    }
    if (branchId !== BRANCH_JAKARTA) {
      const outAt = new Date(at.getTime() - 2 * 86_400_000);
      const inAt = new Date(at.getTime() - 86_400_000);
      const number = issueNumber("stockTransfer", "JKT", outAt)!;
      const lines = [{ partId, qty: String(short) }];
      const cp = (b: string) => ({ kind: "branch" as const, id: b, name: branches.find(b)!.name });
      post({ type: "TRANSFER_OUT", branchId: BRANCH_JAKARTA, store: "stock", date: outAt.toISOString(), number, refType: "stockTransfer", refNumber: number, counterparty: cp(branchId), lines }, { id: "u-wh-jakarta", name: nameOf("u-wh-jakarta") }, (id) => id);
      post({ type: "TRANSFER_IN", branchId, store: "stock", date: inAt.toISOString(), number, refType: "stockTransfer", refNumber: number, counterparty: cp(BRANCH_JAKARTA), lines }, { id: whOf[branchId]!, name: nameOf(whOf[branchId]!) }, (id) => id);
      const stamp = (userId: string, d: Date) => ({ userId, userName: nameOf(userId), at: d.toISOString() });
      transfers.insert({ number, fromBranchId: BRANCH_JAKARTA, toBranchId: branchId, status: "received", lines, note: "Isi stok untuk Sales Order", requested: stamp(whOf[branchId]!, outAt), approved: stamp("u-wh-jakarta", outAt), received: stamp(whOf[branchId]!, inAt), createdAt: outAt.toISOString() });
    }
    return qty;
  };

  const won = quotations.filter((q) => q.status === "won" && q.po).sort((a, b) => a.po!.date.localeCompare(b.po!.date));
  const customerWon = won.filter((q) => q.kind === "customer");
  won.forEach((q, i) => {
    const soDate = new Date(`${q.po!.date}T15:00:00`);
    const so: SalesOrderRow = { id: `so-seed-${i + 1}`, ...orderFromQuotation(q, act(soDate, q.salesId, "created", q.po!.number), soDate) };
    if (q.kind === "engineering") {
      so.status = "in_ppic";
      so.activity.push(act(new Date(soDate.getTime() + 3_600_000), q.salesId, "confirmed"), act(new Date(soDate.getTime() + 3_600_000), q.salesId, "sentToPpic"));
      orders.push(so);
      return;
    }
    // Peran tiap SO menurut urutan dari yang terbaru: 0 Open, 1 Batal, 2 Picking, 3 Dalam pengiriman,
    // 4 Confirmed (belum dikirim), 5–6 Terkirim sebagian, sisanya Terkirim penuh.
    const rank = customerWon.length - 1 - customerWon.indexOf(q);
    if (rank === 1) {
      // PO tidak sesuai → SO batal, quotation kembali Negotiation untuk direvisi.
      const at = new Date(soDate.getTime() + 86_400_000);
      so.status = "cancelled";
      so.cancel = { reason: "Qty di PO customer berbeda dengan quotation", by: nameOf(q.salesId), at: at.toISOString() };
      so.activity.push(act(at, q.salesId, "notMatching", so.cancel.reason));
      q.status = "negotiation";
      q.activity.push(act(at, q.salesId, "reopened", so.number));
      q.po = undefined;
      orders.push(so);
      return;
    }
    if (rank === 0) {
      orders.push(so); // masih Open, menunggu konfirmasi
      return;
    }
    so.status = "ready";
    so.readyAt = new Date(soDate.getTime() + 8_000_000).toISOString();
    so.activity.push(act(new Date(soDate.getTime() + 7_200_000), q.salesId, "confirmed"));
    so.activity.push(act(new Date(soDate.getTime() + 8_000_000), whOf[so.branchId]!, "ready"));
    orders.push(so);

    const plan: "full" | "partial" | "picking" | "transit" | "none" = rank === 2 ? "picking" : rank === 3 ? "transit" : rank === 4 ? "none" : rank <= 6 ? "partial" : "full";
    if (plan === "none") return;
    const created = new Date(soDate.getTime() + 2 * 86_400_000);
    const lines = so.lines
      .filter(isPhysical)
      .map((l) => {
        const want = plan === "partial" ? String(Math.max(1, Math.floor(Number(l.qty) / 2))) : l.qty;
        if (l.type !== "part") return { l, qty: want };
        if (plan !== "picking") ensureStock(l.refId!, so.branchId, want, created);
        const have = qtyOf(l.refId!, so.branchId, "stock");
        const qty = compareDecimal(have, want) === -1 ? (roundDecimal(have, 0) ?? "0") : want;
        return { l, qty };
      })
      .filter((x) => Number(x.qty) > 0);
    if (!lines.length) return;
    const number = issueNumber("deliveryNote", code(so.branchId), created)!;
    const sj: DeliveryRow = {
      id: `sj-seed-${deliveries.length + 1}`, number, soId: so.id, soNumber: so.number, branchId: so.branchId, customerId: so.customerId, salesId: so.salesId,
      status: plan === "picking" ? "picking" : plan === "transit" ? "in_transit" : "received",
      lines: lines.map(({ l, qty }) => ({ soLineId: l.id, type: l.type, refId: l.refId, name: l.name, uom: l.uom, qty })),
      shipTo: shipTo(so.customerId), activity: [act(created, so.salesId, "created"), act(created, so.salesId, "confirmed")], createdAt: created.toISOString(),
    };
    if (plan !== "picking") {
      const picked = new Date(created.getTime() + 4 * 3_600_000);
      const partLines = sj.lines.filter((l) => l.type === "part").map((l) => ({ partId: l.refId!, qty: l.qty }));
      if (partLines.length) {
        post(
          { type: "SALES_OUT", branchId: so.branchId, store: "stock", date: picked.toISOString(), number, refType: "deliveryNote", refNumber: number, counterparty: { kind: "customer", id: so.customerId, name: customers.find(so.customerId)?.name ?? "" }, lines: partLines },
          { id: whOf[so.branchId]!, name: nameOf(whOf[so.branchId]!) },
          (id) => id,
        );
      }
      sj.activity.push(act(picked, whOf[so.branchId]!, "picked"));
    }
    if (sj.status === "received") {
      const at = new Date(created.getTime() + 26 * 3_600_000);
      sj.pod = { receiverName: customers.find(so.customerId)?.contactName ?? "Penerima", receivedAt: at.toISOString(), photo: { name: `pod-${number.replace(/\//g, "-")}.jpg`, size: 734_000, type: "image/jpeg" } };
      sj.activity.push(act(at, so.salesId, "received", sj.pod.receiverName));
    }
    deliveries.push(sj);
  });

  // Retur: satu reject sudah diterima gudang, satu salah part menunggu gudang.
  const received = deliveries.filter((d) => d.status === "received" && d.lines.some((l) => l.type === "part"));
  [received[0], received[1]].forEach((sj, k) => {
    if (!sj) return;
    const line = sj.lines.find((l) => l.type === "part")!;
    const at = new Date(new Date(sj.pod!.receivedAt).getTime() + 3 * 86_400_000);
    const reason = k === 0 ? "reject" : "wrong_part";
    const number = issueNumber("salesReturn", code(sj.branchId), at)!;
    const ret: SalesReturnRow = {
      id: `rtn-seed-${k + 1}`, number, deliveryId: sj.id, deliveryNumber: sj.number, soId: sj.soId, soNumber: sj.soNumber, branchId: sj.branchId, customerId: sj.customerId, salesId: sj.salesId,
      status: k === 0 ? "received" : "submitted",
      lines: [{ soLineId: line.soLineId, refId: line.refId, name: line.name, uom: line.uom, qty: "1", reason }],
      note: k === 0 ? "Bearing aus/berbunyi saat uji putar" : "Tipe tidak sesuai permintaan",
      activity: [act(at, sj.salesId, "created")], createdAt: at.toISOString(),
    };
    if (k === 0) {
      const got = new Date(at.getTime() + 2 * 86_400_000);
      post(
        { type: "RETURN_IN", branchId: sj.branchId, store: "reject", date: got.toISOString(), number, refType: "salesReturn", refNumber: number, counterparty: { kind: "customer", id: sj.customerId, name: customers.find(sj.customerId)?.name ?? "" }, note: ret.note, lines: [{ partId: line.refId!, qty: "1" }] },
        { id: whOf[sj.branchId]!, name: nameOf(whOf[sj.branchId]!) },
        (id) => id,
      );
      ret.activity.push(act(got, whOf[sj.branchId]!, "receivedByWarehouse"));
    }
    sj.status = "returned";
    returns.push(ret);
  });

  return { orders, deliveries, returns };
}
