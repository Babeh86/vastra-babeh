/**
 * @floorplan P-03 — A queue of work waiting on someone.
 * @reference /design/floorplans/worklist
 *
 * Purchase — Persetujuan Penerimaan (012): Purchasing memutuskan GR yang dicatat Warehouse.
 * Setujui → stok baik masuk, draft AP menunggu invoice. Minta ganti → PO tetap terbuka.
 */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { ArrowUUpLeft, ArrowsClockwise, CheckCircle, Hourglass, Package } from "@phosphor-icons/react";
import { Button, Code, DataTable, DateValue, PageShell, Status, type DataTableColumn } from "@ozwals/ui";
import { useHasPermission } from "@ozwals/auth";
import { useGoodsReceipts, useGoodsReceiptDecision, type GoodsReceipt, type GoodsReceiptStatus } from "../purchase.api";
import { ReplacementDialog } from "../components/ReplacementDialog";
import { useVendorReturnMutation } from "@/features/warehouse/warehouse.api";

export function GoodsReceiptsPage() {
  const { t } = useTranslation("purchase");
  const navigate = useNavigate();
  const canDecide = useHasPermission("purchase.receipt.approve");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | GoodsReceiptStatus>("pending");
  const [replacing, setReplacing] = useState<GoodsReceipt | null>(null);
  const query = useGoodsReceipts({ q: search, filter: status ? { status } : {}, sort: [{ field: "number", direction: "desc" }] });
  const decide = useGoodsReceiptDecision();
  const createReturn = useVendorReturnMutation();
  const all = useGoodsReceipts({ sort: [{ field: "number", direction: "desc" }] });

  const pending = (all.data?.rows ?? []).filter((r) => r.status === "pending").length;
  const replacement = (all.data?.rows ?? []).filter((r) => r.status === "replacement").length;

  const approve = (gr: GoodsReceipt) =>
    decide.mutate(
      { id: gr.id, action: "approve" },
      {
        onSuccess: () => toast.success(t("receipts.approved")),
        onError: (error) => toast.error(error.message),
      },
    );

  const columns = useMemo<DataTableColumn<GoodsReceipt>[]>(
    () => [
      { id: "number", header: t("columns.number"), cell: ({ row }) => <Code value={row.original.number} /> },
      { id: "po", header: t("receipts.po"), cell: ({ row }) => <Code value={row.original.poNumber} /> },
      { id: "vendor", header: t("columns.vendor"), cell: ({ row }) => row.original.vendorName },
      { id: "receivedAt", header: t("receipts.receivedAt"), meta: { hideBelow: "md" }, cell: ({ row }) => <DateValue value={row.original.receivedAt} /> },
      {
        id: "qty",
        header: t("receipts.qty"),
        meta: { align: "end" },
        cell: ({ row }) => {
          const good = row.original.lines.reduce((n, l) => n + Number(l.received), 0);
          const rej = row.original.lines.reduce((n, l) => n + Number(l.reject), 0);
          return t("receipts.qtySummary", { good, reject: rej });
        },
      },
      {
        id: "condition",
        header: t("receipts.colCondition"),
        cell: ({ row }) => (
          <Status
            status={{
              id: row.original.condition,
              label: t(`receiptDetail.condition.${row.original.condition}`),
              tone: row.original.condition === "complete" ? "success" : row.original.condition === "reject" ? "danger" : "warning",
            }}
          />
        ),
      },
      {
        id: "reject",
        header: t("receipts.reject"),
        meta: { align: "end" },
        cell: ({ row }) => {
          const rejected = row.original.lines.reduce((n, l) => n + Number(l.reject || 0), 0);
          return rejected > 0 ? <span className="font-medium text-danger">{rejected}</span> : <span className="text-muted-foreground">—</span>;
        },
      },
      {
        id: "action",
        header: "",
        cell: ({ row }) => {
          const rejected = row.original.lines.reduce((n, l) => n + Number(l.reject || 0), 0);
          if (rejected <= 0) return null;
          return (
            <Button
              size="sm"
              variant="outline"
              disabled={createReturn.isPending}
              onClick={(e) => {
                e.stopPropagation();
                createReturn.mutate(
                  { body: { grId: row.original.id } },
                  {
                    onSuccess: (r) => {
                      if (r && "id" in r) {
                        toast.success(t("receipts.returnCreated", { number: r.number }));
                        navigate(`/warehouse/returns/${r.id}`);
                      }
                    },
                    onError: (err) => toast.error(err.message),
                  },
                );
              }}
            >
              <ArrowUUpLeft /> {t("receipts.createReturn")}
            </Button>
          );
        },
      },
      {
        id: "status",
        header: t("columns.status"),
        cell: ({ row }) => (
          <Status
            status={{
              id: row.original.status,
              label: t(`receiptStatus.${row.original.status}`),
              tone: row.original.status === "approved" ? "success" : row.original.status === "replacement" ? "danger" : "warning",
            }}
          />
        ),
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) =>
          canDecide && row.original.status === "pending" ? (
            <div className="flex gap-2">
              <Button
                size="sm"
                disabled={decide.isPending}
                onClick={(event) => {
                  event.stopPropagation();
                  approve(row.original);
                }}
              >
                <CheckCircle /> {t("receipts.approve")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={decide.isPending}
                onClick={(event) => {
                  event.stopPropagation();
                  setReplacing(row.original);
                }}
              >
                <ArrowsClockwise /> {t("receipts.requestReplacement")}
              </Button>
            </div>
          ) : null,
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- approve memakai decide stabil
    [t, canDecide, decide.isPending, createReturn, navigate],
  );

  return (
    <PageShell
      title={t("receipts.decisionTitle")}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder={t("receipts.search")}
      cards={[
        { label: t("receipts.cards.waiting"), value: String(pending), icon: Hourglass, tone: "warning", onClick: () => setStatus("pending") },
        { label: t("receipts.cards.replacement"), value: String(replacement), icon: ArrowsClockwise, tone: "danger", onClick: () => setStatus("replacement") },
        { label: t("receipts.cards.total"), value: String(all.data?.rows.length ?? "—"), icon: Package, onClick: () => setStatus("") },
      ]}
      filterBar={
        <select
          aria-label={t("columns.status")}
          value={status}
          onChange={(e) => setStatus(e.target.value as "" | GoodsReceiptStatus)}
          className="h-[var(--control-h-sm)] rounded-[var(--radius-input)] border border-border bg-surface px-2 text-sm"
        >
          <option value="">{t("filter.allStatuses")}</option>
          <option value="pending">{t("receiptStatus.pending")}</option>
          <option value="replacement">{t("receiptStatus.replacement")}</option>
          <option value="approved">{t("receiptStatus.approved")}</option>
        </select>
      }
    >
      <DataTable
        columns={columns}
        data={query.data?.rows ?? []}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.id}
        onRowClick={(row) => navigate(`/purchase/receipts/${row.id}`)}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("receipts.empty"), noRecordsDescription: t("receipts.emptyHint") }}
      />
      <ReplacementDialog gr={replacing} onClose={() => setReplacing(null)} />
    </PageShell>
  );
}
