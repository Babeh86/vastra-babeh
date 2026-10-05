/**
 * /warehouse/transfers — Requested → (approve, stok asal keluar) In Transit → (receive, stok
 * tujuan masuk) Received; atau Cancelled sebelum diterima (stok dikembalikan ke asal bila sudah
 * keluar). Gudang hanya beraksi untuk cabangnya sendiri; Superadmin semua.
 */
import { conflict, created, fail, http, invalid, notFound, ok, readListQuery, requireAuth, say, type DemoUser, type Say } from "@ozwals/mock-server";
import { compareDecimal } from "@ozwals/utils";
import { branches } from "../master/branches.mock";
import { parts } from "../master/parts.mock";
import { users } from "../master/users.mock";
import { issueNumber } from "../settings.mock";
import { branchOf, canActOn, pageOf, postError } from "./inventory.mock";
import { post, transfers, type Stamp, type TransferRow } from "./state";

const stampOf = (user: DemoUser): Stamp => ({ userId: user.id, userName: users.find(user.id)?.name ?? user.name, at: new Date().toISOString() });
const branchCp = (branchId: string) => ({ kind: "branch" as const, id: branchId, name: branches.find(branchId)?.name ?? branchId });
const forbidden = (s: Say, idText: string, enText: string) => fail(403, "forbidden", s(idText, enText));

export function transferHandlers(base: string) {
  const url = `${base}/warehouse/transfers`;
  const load = (s: Say, id: string) => transfers.find(id) ?? notFound(s("Transfer tidak ditemukan.", "Transfer not found."));

  return [
    http.get(url, ({ request }) => {
      const guard = requireAuth(request, "warehouse.transfer.read");
      if (guard.response) return guard.response;
      const q = readListQuery(request);
      const f = q.filter ?? {};
      const own = branchOf(guard.user);
      const search = q.search?.toLowerCase();
      const rows = transfers.where(
        (t) =>
          (!f.status || t.status === f.status) &&
          (f.direction !== "in" || !own || t.toBranchId === own) &&
          (f.direction !== "out" || !own || t.fromBranchId === own) &&
          (!search || t.number.toLowerCase().includes(search)),
      );
      const { rows: page, pagination } = pageOf(rows, { ...q, sort: q.sort ?? "createdAt:desc" }, { createdAt: (t) => t.createdAt, number: (t) => t.number });
      return ok(page, { pagination });
    }),

    /** Jumlah yang menunggu aksi cabang user — angka di tab. */
    http.get(`${url}/counts`, ({ request }) => {
      const guard = requireAuth(request, "warehouse.transfer.read");
      if (guard.response) return guard.response;
      const own = branchOf(guard.user);
      return ok({
        incoming: transfers.where((t) => t.status === "in_transit" && (!own || t.toBranchId === own)).length,
        outgoing: transfers.where((t) => t.status === "requested" && (!own || t.fromBranchId === own)).length,
      });
    }),

    http.get(`${url}/:id`, ({ request, params }) => {
      const guard = requireAuth(request, "warehouse.transfer.read");
      if (guard.response) return guard.response;
      const row = load(say(request), String(params.id));
      return row instanceof Response ? row : ok(row);
    }),

    http.post(url, async ({ request }) => {
      const s = say(request);
      const guard = requireAuth(request, "warehouse.transfer.write");
      if (guard.response) return guard.response;
      const body = (await request.json()) as { fromBranchId: string; toBranchId: string; note?: string; lines: { partId: string; qty: string }[] };
      const errors: Record<string, string[]> = {};
      if (!branches.find(body.fromBranchId)) errors.fromBranchId = [s("Cabang asal wajib dipilih.", "Source branch is required.")];
      if (!branches.find(body.toBranchId)) errors.toBranchId = [s("Cabang tujuan wajib dipilih.", "Destination branch is required.")];
      if (body.fromBranchId && body.fromBranchId === body.toBranchId) errors.toBranchId = [s("Cabang tujuan harus berbeda dari asal.", "Destination must differ from source.")];
      if (!body.lines?.length) errors.lines = [s("Minimal satu baris part.", "At least one part line.")];
      (body.lines ?? []).forEach((l, i) => {
        if (!parts.find(l.partId)) errors[`lines.${i}.partId`] = [s("Part tidak ditemukan.", "Part not found.")];
        if (!/^\d+(\.\d+)?$/.test(l.qty ?? "") || compareDecimal(l.qty, "0") !== 1) errors[`lines.${i}.qty`] = [s("Qty harus lebih dari 0.", "Qty must be greater than 0.")];
      });
      if (Object.keys(errors).length) return invalid(errors);
      // Yang meminta adalah cabang tujuan.
      if (!canActOn(guard.user, body.toBranchId)) return forbidden(s, "Permintaan transfer dibuat oleh cabang tujuan.", "A transfer request is raised by the destination branch.");
      const row = transfers.insert({
        number: issueNumber("stockTransfer", branches.find(body.fromBranchId)!.code) ?? "TRF",
        fromBranchId: body.fromBranchId,
        toBranchId: body.toBranchId,
        status: "requested",
        lines: body.lines.map(({ partId, qty }) => ({ partId, qty })),
        note: body.note || undefined,
        requested: stampOf(guard.user),
        createdAt: new Date().toISOString(),
      } as Omit<TransferRow, "id">);
      return created(row);
    }),

    http.post(`${url}/:id/approve`, ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "warehouse.transfer.write");
      if (guard.response) return guard.response;
      const row = load(s, String(params.id));
      if (row instanceof Response) return row;
      if (row.status !== "requested") return conflict("invalid_status", s("Hanya transfer berstatus Diminta yang bisa disetujui.", "Only requested transfers can be approved."));
      if (!canActOn(guard.user, row.fromBranchId)) return forbidden(s, "Hanya gudang cabang asal yang bisa menyetujui & mengirim.", "Only the source branch warehouse can approve and ship.");
      const result = post(
        { type: "TRANSFER_OUT", branchId: row.fromBranchId, store: "stock", number: row.number, refType: "stockTransfer", refNumber: row.number, counterparty: branchCp(row.toBranchId), lines: row.lines },
        { id: guard.user.id, name: stampOf(guard.user).userName },
        s,
      );
      if (!Array.isArray(result)) return postError(result);
      return ok(transfers.update(row.id, { status: "in_transit", approved: stampOf(guard.user) }));
    }),

    http.post(`${url}/:id/receive`, ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "warehouse.transfer.write");
      if (guard.response) return guard.response;
      const row = load(s, String(params.id));
      if (row instanceof Response) return row;
      if (row.status !== "in_transit") return conflict("invalid_status", s("Hanya transfer Dalam Perjalanan yang bisa diterima.", "Only in-transit transfers can be received."));
      if (!canActOn(guard.user, row.toBranchId)) return forbidden(s, "Hanya gudang cabang tujuan yang bisa menerima.", "Only the destination branch warehouse can receive.");
      const result = post(
        { type: "TRANSFER_IN", branchId: row.toBranchId, store: "stock", number: row.number, refType: "stockTransfer", refNumber: row.number, counterparty: branchCp(row.fromBranchId), lines: row.lines },
        { id: guard.user.id, name: stampOf(guard.user).userName },
        s,
      );
      if (!Array.isArray(result)) return postError(result);
      return ok(transfers.update(row.id, { status: "received", received: stampOf(guard.user) }));
    }),

    http.post(`${url}/:id/cancel`, async ({ request, params }) => {
      const s = say(request);
      const guard = requireAuth(request, "warehouse.transfer.write");
      if (guard.response) return guard.response;
      const row = load(s, String(params.id));
      if (row instanceof Response) return row;
      const { reason } = (await request.json().catch(() => ({}))) as { reason?: string };
      if (!reason?.trim()) return invalid({ reason: [s("Alasan pembatalan wajib diisi.", "A cancellation reason is required.")] });
      if (row.status !== "requested" && row.status !== "in_transit") return conflict("invalid_status", s("Transfer yang sudah diterima atau dibatalkan tidak bisa dibatalkan.", "A received or cancelled transfer cannot be cancelled."));
      if (!canActOn(guard.user, row.fromBranchId) && !canActOn(guard.user, row.toBranchId)) return forbidden(s, "Hanya cabang asal atau tujuan yang bisa membatalkan.", "Only the source or destination branch can cancel.");
      if (row.status === "in_transit") {
        // Barang sudah keluar dari asal — kembalikan.
        const result = post(
          { type: "TRANSFER_IN", branchId: row.fromBranchId, store: "stock", number: row.number, refType: "stockTransfer", refNumber: row.number, counterparty: branchCp(row.toBranchId), note: s(`Batal: ${reason}`, `Cancelled: ${reason}`), lines: row.lines },
          { id: guard.user.id, name: stampOf(guard.user).userName },
          s,
        );
        if (!Array.isArray(result)) return postError(result);
      }
      return ok(transfers.update(row.id, { status: "cancelled", cancelled: { ...stampOf(guard.user), reason: reason.trim() } }));
    }),
  ];
}
