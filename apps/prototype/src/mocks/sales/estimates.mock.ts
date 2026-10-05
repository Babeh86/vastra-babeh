/**
 * Backend palsu /engineering/estimates — lapisan di atas price request (koleksi `priceRequests`).
 * Engineering mengisi HPP (biaya pokok); Engineering Manager menyetujui. Harga jual ditentukan Sales
 * di quotation (lihat 004). Analisa gambar = simulasi (saran material deterministik dari master);
 * parser CAD sungguhan menggantikan isi endpoint saat backend ada.
 */
import { faker } from "@faker-js/faker/locale/id_ID";
import { conflict, created, fail, http, invalid, notFound, ok, readListQuery, requireAuth, say, type DemoUser, type Say } from "@ozwals/mock-server";
import { computeEstimate, type EstimateConsumable, type EstimateIndirect, type EstimateLabor, type EstimateMaterial } from "@ozwals/utils";
import { categories } from "../master/references.mock";
import { parts } from "../master/parts.mock";
import { users } from "../master/users.mock";
import { getSetting } from "../settings.mock";
import { pageOf } from "../inventory/inventory.mock";
import type { Estimate, PriceRequestRow } from "./core";
import { priceRequests } from "./state";

const nameOf = (u: DemoUser) => users.find(u.id)?.name ?? u.name;
const priceOf = (partId: string) => parts.find(partId)?.avgPrice ?? "0";
const canRead = (u: DemoUser) => u.permissions.includes("*") || u.permissions.includes("engineering.estimate.read") || u.permissions.includes("engineering.request.read");
const defaultIndirect = (): EstimateIndirect => getSetting<EstimateIndirect>("engineering") ?? { overheadPct: "12", adminPct: "5", depreciationPct: "2", safetyPct: "2", maintenancePct: "3" };

type EstimateBody = {
  material: EstimateMaterial[];
  labor: EstimateLabor[];
  consumable: EstimateConsumable[];
  indirect: EstimateIndirect;
  drawings: { name: string; size: number; type: string }[];
  note?: string;
};

/** Hitung ulang & bentuk objek estimate dari input editor. */
function buildEstimate(body: EstimateBody, qty: string, actor: DemoUser): Estimate {
  const t = computeEstimate({ material: body.material ?? [], labor: body.labor ?? [], consumable: body.consumable ?? [], indirect: body.indirect ?? defaultIndirect() }, qty, priceOf);
  return {
    material: body.material ?? [],
    labor: body.labor ?? [],
    consumable: body.consumable ?? [],
    indirect: body.indirect ?? defaultIndirect(),
    drawings: body.drawings ?? [],
    total1: t.total1,
    total2: t.total2,
    hpp: t.hpp,
    hppPerUnit: t.hppPerUnit,
    note: body.note,
    by: nameOf(actor),
    at: new Date().toISOString(),
  };
}

/** Daftar part conveyor yang masuk akal untuk "diekstrak" dari sebuah gambar teknik. */
const DRAWING_PART_CATS = ["PLAT", "FASTENER", "BEARING", "ROLLER", "MOTOR"];

export function estimateHandlers(base: string) {
  const url = `${base}/engineering/estimates`;
  const load = (s: Say, u: DemoUser, id: string): PriceRequestRow | Response => {
    const pr = priceRequests.find(id);
    if (!pr || !canRead(u)) return notFound(s("Estimasi tidak ditemukan.", "Estimate not found."));
    return pr;
  };

  return [
    http.get(`${url}/summary`, ({ request }) => {
      const guard = requireAuth(request);
      if (guard.response) return guard.response;
      if (!canRead(guard.user)) return fail(403, "forbidden", say(request)("Anda tidak punya akses.", "You do not have access."));
      const all = priceRequests.all();
      return ok({
        requested: all.filter((r) => r.status === "requested").length,
        onProcess: all.filter((r) => r.status === "on_process").length,
        waitingApproval: all.filter((r) => r.status === "waiting_approval").length,
        estimated: all.filter((r) => r.status === "estimated").length,
      });
    }),

    http.get(url, ({ request }) => {
      const guard = requireAuth(request);
      if (guard.response) return guard.response;
      if (!canRead(guard.user)) return fail(403, "forbidden", say(request)("Anda tidak punya akses.", "You do not have access."));
      const q = readListQuery(request);
      const f = q.filter ?? {};
      const search = q.search?.toLowerCase();
      const rows = priceRequests.where(
        (r) => (!f.status || r.status === f.status) && (!search || r.number.toLowerCase().includes(search) || r.title.toLowerCase().includes(search)),
      );
      const { rows: page, pagination } = pageOf(rows, { ...q, sort: q.sort ?? "createdAt:desc" }, { createdAt: (r) => r.createdAt, number: (r) => r.number });
      return ok(page, { pagination });
    }),

    http.get(`${url}/:id`, ({ request, params }) => {
      const guard = requireAuth(request);
      if (guard.response) return guard.response;
      const pr = load(say(request), guard.user, String(params.id));
      return pr instanceof Response ? pr : ok(pr);
    }),

    /** Simpan perhitungan HPP (status requested/on_process → on_process). */
    http.put(`${url}/:id`, async ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "engineering.estimate.write");
      if (guard.response) return guard.response;
      const pr = load(s, guard.user, String(params.id));
      if (pr instanceof Response) return pr;
      if (pr.status !== "requested" && pr.status !== "on_process") return conflict("locked", s("Estimasi sudah dikirim/disetujui dan terkunci.", "The estimate is submitted/approved and locked."));
      const body = (await request.json()) as EstimateBody;
      const estimate = buildEstimate(body, pr.qty, guard.user);
      return ok(priceRequests.update(pr.id, { estimate, status: "on_process" }));
    }),

    http.post(`${url}/:id/submit`, async ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "engineering.estimate.write");
      if (guard.response) return guard.response;
      const pr = load(s, guard.user, String(params.id));
      if (pr instanceof Response) return pr;
      if (pr.status !== "requested" && pr.status !== "on_process") return conflict("invalid_status", s("Hanya estimasi yang sedang dikerjakan yang bisa dikirim.", "Only an in-progress estimate can be submitted."));
      // Boleh menyertakan perubahan terakhir sebelum submit.
      const body = (await request.json().catch(() => null)) as EstimateBody | null;
      const estimate = body ? buildEstimate(body, pr.qty, guard.user) : pr.estimate;
      if (!estimate || (!estimate.material.length && !estimate.labor.length && !estimate.consumable.length)) {
        return invalid({ lines: [s("Isi minimal satu baris material, labor, atau consumable.", "Add at least one material, labor, or consumable line.")] });
      }
      return ok(priceRequests.update(pr.id, { estimate, status: "waiting_approval" }));
    }),

    http.post(`${url}/:id/approve`, ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "engineering.estimate.approve");
      if (guard.response) return guard.response;
      const pr = load(s, guard.user, String(params.id));
      if (pr instanceof Response) return pr;
      if (pr.status !== "waiting_approval") return conflict("invalid_status", s("Estimasi tidak sedang menunggu approval.", "The estimate is not waiting for approval."));
      return ok(priceRequests.update(pr.id, { status: "estimated", estimate: pr.estimate ? { ...pr.estimate, by: nameOf(guard.user), at: new Date().toISOString() } : pr.estimate }));
    }),

    http.post(`${url}/:id/reject`, async ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "engineering.estimate.approve");
      if (guard.response) return guard.response;
      const pr = load(s, guard.user, String(params.id));
      if (pr instanceof Response) return pr;
      if (pr.status !== "waiting_approval") return conflict("invalid_status", s("Estimasi tidak sedang menunggu approval.", "The estimate is not waiting for approval."));
      const { note } = (await request.json().catch(() => ({}))) as { note?: string };
      if (!note?.trim()) return invalid({ note: [s("Alasan penolakan wajib diisi.", "A rejection reason is required.")] });
      return ok(priceRequests.update(pr.id, { status: "on_process", estimate: pr.estimate ? { ...pr.estimate, note: s(`Ditolak: ${note}`, `Rejected: ${note}`) } : pr.estimate }));
    }),

    /**
     * Analisa gambar → saran material. Simulasi: deterministik dari nama file (faker seed), memilih
     * part conveyor dari master + qty. Parser CAD sungguhan menggantikan isi handler ini.
     */
    http.post(`${url}/:id/analyze`, async ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "engineering.estimate.write");
      if (guard.response) return guard.response;
      const pr = load(s, guard.user, String(params.id));
      if (pr instanceof Response) return pr;
      const { fileName } = (await request.json().catch(() => ({}))) as { fileName?: string };
      let seed = 0;
      for (const ch of fileName ?? pr.title) seed = (seed * 31 + ch.charCodeAt(0)) % 1_000_000;
      faker.seed(seed + 1);
      const catIds = new Set(categories.all().filter((c) => DRAWING_PART_CATS.includes(c.code)).map((c) => c.id));
      const pool = parts.all().filter((p) => p.status === "aktif" && catIds.has(p.categoryId));
      const suggestions = faker.helpers.arrayElements(pool, { min: 3, max: 6 }).map((p) => ({
        partId: p.id,
        qty: String(faker.number.int({ min: 1, max: 12 })),
        reason: s("terdeteksi di gambar", "detected in drawing"),
      }));
      return created({ suggestions, simulated: true });
    }),
  ];
}
