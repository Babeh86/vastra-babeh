/**
 * Backend palsu /dashboard/* — ringkasan peran, pusat notifikasi, kotak approval, audit.
 * Kontrak di features/dashboard/dashboard.api.ts. Hanya membaca; angka mengikuti izin pengguna
 * dan dihitung dari koleksi ERP (PO, WO, invoice, dsb.).
 */
import { http, noContent, ok, requireAuth, type DemoUser } from "@ozwals/mock-server";
import {
  approvals,
  auditTrail,
  invoices,
  machineStates,
  notifications,
  orderRequests,
  payables,
  ppicWorkOrders,
  productionWorkOrders,
  purchaseOrders,
} from "./erp/state";
import type { DashboardData, DashboardKpi, SeriesPoint } from "@/features/dashboard/dashboard.api";

const has = (user: DemoUser, p: string) =>
  user.permissions.includes("*") || user.permissions.includes(p);
const money = (n: number) => String(Math.round(n));
const MONTHS = ["Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des", "Jan", "Feb", "Mar", "Apr"];
const seriesOf = (base: number): SeriesPoint[] =>
  MONTHS.map((label, i) => ({
    label,
    valueCount: Math.round(base * (0.82 + ((i * 37) % 46) / 100)),
  }));

function kpisFor(user: DemoUser): DashboardKpi[] {
  const kpis: DashboardKpi[] = [];
  const pos = purchaseOrders.all();
  const wos = productionWorkOrders.all();
  const inv = invoices.all();
  const aps = payables.all();
  if (has(user, "sales.order.read")) {
    kpis.push({
      id: "salesMonth",
      value: money(inv.reduce((n, i) => n + Number(i.total), 0) * 0.15),
      format: "money",
      tone: "success",
      href: "/sales/orders",
    });
    kpis.push({ id: "salesTargetPct", value: "82", format: "percent", tone: "info" });
    kpis.push({
      id: "quotationOpen",
      value: String(orderRequests.all().filter((r) => r.status !== "done").length),
      format: "number",
      href: "/sales/quotations",
    });
    kpis.push({
      id: "deliveryLate",
      value: "3",
      format: "number",
      tone: "danger",
      href: "/sales/deliveries",
    });
  }
  if (has(user, "purchase.request.read")) {
    kpis.push({
      id: "poPending",
      value: String(pos.filter((p) => p.status === "waiting_approval").length),
      format: "number",
      tone: "warning",
      href: "/purchase/orders",
    });
    kpis.push({
      id: "poLate",
      value: String(pos.filter((p) => p.status === "sent" || p.status === "partial").length),
      format: "number",
      tone: "danger",
      href: "/purchase/orders",
    });
  }
  if (has(user, "ppic.workorder.read") || has(user, "production.progress.read")) {
    kpis.push({
      id: "woRunning",
      value: String(
        wos.filter((w) => w.status === "in_progress").length +
          ppicWorkOrders.all().filter((w) => w.status === "released").length,
      ),
      format: "number",
      tone: "info",
      href: "/production/work-orders",
    });
    kpis.push({
      id: "machineDown",
      value: String(machineStates.all().filter((m) => m.state === "down").length),
      format: "number",
      tone: "danger",
      href: "/production/machines",
    });
  }
  if (has(user, "accounting.invoice.read")) {
    kpis.push({
      id: "arOutstanding",
      value: money(inv.reduce((n, i) => n + Number(i.outstanding), 0)),
      format: "money",
      tone: "warning",
      href: "/accounting/invoices",
    });
    kpis.push({
      id: "overdueAr",
      value: String(inv.filter((i) => i.status === "overdue").length),
      format: "number",
      tone: "danger",
      href: "/accounting/invoices",
    });
    kpis.push({
      id: "apOutstanding",
      value: money(aps.reduce((n, p) => n + Number(p.outstanding), 0)),
      format: "money",
      tone: "info",
      href: "/accounting/payables",
    });
  }
  return kpis;
}

function buildSeries(user: DemoUser): DashboardData["series"] {
  const out: DashboardData["series"] = [];
  if (has(user, "sales.order.read")) out.push({ id: "sales", points: seriesOf(520_000_000) });
  if (has(user, "accounting.invoice.read")) out.push({ id: "cash", points: seriesOf(470_000_000) });
  if (has(user, "production.progress.read") || has(user, "ppic.workorder.read"))
    out.push({ id: "production", points: seriesOf(60).slice(6) });
  return out;
}

export function dashboardHandlers(base: string) {
  const url = `${base}/dashboard`;
  const guard = (request: Request) => requireAuth(request, "dashboard.read");
  return [
    http.get(`${url}/summary`, ({ request }) => {
      const g = guard(request);
      if (g.response) return g.response;
      const data: DashboardData = { kpis: kpisFor(g.user), series: buildSeries(g.user) };
      return ok(data);
    }),
    http.get(`${url}/queues`, ({ request }) => {
      const g = guard(request);
      if (g.response) return g.response;
      const q: { id: string; count: number; tone: "info" | "warning" | "danger"; href: string }[] =
        [];
      if (has(g.user, "purchase.order.approve")) {
        const n = purchaseOrders.all().filter((p) => p.status === "waiting_approval").length;
        q.push({ id: "approvals", count: n, tone: "warning", href: "/dashboard/notifications" });
      }
      q.push({
        id: "notifications",
        count: notifications.all().filter((n) => !n.read).length,
        tone: "info",
        href: "/dashboard/notifications",
      });
      if (has(g.user, "accounting.invoice.read")) {
        q.push({
          id: "due",
          count: invoices.all().filter((i) => i.status === "overdue" || i.status === "sent").length,
          tone: "danger",
          href: "/accounting/invoices",
        });
      }
      return ok(q);
    }),
    http.get(`${url}/notifications`, ({ request }) => {
      const g = guard(request);
      return g.response ?? ok(notifications.all());
    }),
    http.get(`${url}/approvals`, ({ request }) => {
      const g = guard(request);
      return g.response ?? ok(approvals.all());
    }),
    http.get(`${url}/audit`, ({ request }) => {
      const g = guard(request);
      return g.response ?? ok(auditTrail.all());
    }),
    http.post(`${url}/notifications/read`, ({ request }) => {
      const g = guard(request);
      if (g.response) return g.response;
      for (const n of notifications.all()) notifications.update(n.id, { ...n, read: true });
      return noContent();
    }),
  ];
}
