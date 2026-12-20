/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * PPIC — Bon pengambilan bahan untuk produksi (ditujukan ke Gudang).
 * Satu bon per Work Order; gudang menyetujui lalu barang keluar dari stok.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Package } from "@phosphor-icons/react";
import { Button, Code, DataTable, DateValue, PageShell, Status, type DataTableColumn } from "@ozwals/ui";
import { useBons, type PpicBon } from "../ppic.api";

const TONE: Record<PpicBon["status"], "neutral" | "success" | "danger"> = {
  submitted: "neutral",
  approved: "success",
  rejected: "danger",
  cancelled: "neutral",
};

export function PpicBonsPage() {
  const { t } = useTranslation("ppic");
  const navigate = useNavigate();
  const query = useBons();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"" | PpicBon["status"]>("");

  const rows = useMemo(() => {
    const list = (query.data ?? []).filter((b) => !status || b.status === status);
    const needle = search.trim().toLowerCase();
    return needle ? list.filter((b) => b.number.toLowerCase().includes(needle) || b.woNumber.toLowerCase().includes(needle)) : list;
  }, [query.data, search, status]);

  const columns = useMemo<DataTableColumn<PpicBon>[]>(
    () => [
      { id: "number", header: t("bons.number"), cell: ({ row }) => <Code value={row.original.number} /> },
      {
        id: "wo",
        header: t("bons.wo"),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{row.original.woNumber}</span>
            <span className="text-xs text-muted-foreground">{row.original.projectNumber}</span>
          </div>
        ),
      },
      { id: "lines", header: t("bons.lines"), meta: { align: "end" }, cell: ({ row }) => String(row.original.lines.length) },
      {
        id: "issued",
        header: t("bonDetail.issued"),
        meta: { align: "end", hideBelow: "md" },
        cell: ({ row }) => {
          if (row.original.status !== "approved") return <span className="text-muted-foreground">—</span>;
          const asked = row.original.lines.reduce((n, l) => n + Number(l.qty), 0);
          const issued = row.original.lines.reduce((n, l) => n + Number(l.issuedQty ?? 0), 0);
          return <span className={issued < asked ? "font-medium text-warning-on-tint" : undefined}>{issued} / {asked}</span>;
        },
      },
      { id: "date", header: t("columns.due"), meta: { hideBelow: "md" }, cell: ({ row }) => <DateValue value={row.original.createdAt} /> },
      {
        id: "status",
        header: t("columns.status"),
        cell: ({ row }) => (
          <div className="flex flex-col gap-0.5">
            <Status status={{ id: row.original.status, label: t(`bons.status.${row.original.status}`), tone: TONE[row.original.status] }} />
            {row.original.rejectedReason ? <span className="text-xs text-danger">{row.original.rejectedReason}</span> : null}
          </div>
        ),
      },
    ],
    [t],
  );

  return (
    <PageShell
      title={t("bons.title")}
      action={
        <Button size="sm" onClick={() => navigate("/ppic/work-orders")}>
          <Package /> {t("bons.newFromWo")}
        </Button>
      }
      cards={[
        { label: t("bons.cards.total"), value: String(query.data?.length ?? "—"), icon: Package, onClick: () => setStatus(""), active: status === "" },
        { label: t("bons.cards.submitted"), value: String(query.data?.filter((b) => b.status === "submitted").length ?? "—"), icon: Package, tone: "warning", onClick: () => setStatus(status === "submitted" ? "" : "submitted"), active: status === "submitted" },
        { label: t("bons.cards.approved"), value: String(query.data?.filter((b) => b.status === "approved").length ?? "—"), icon: Package, tone: "success", onClick: () => setStatus(status === "approved" ? "" : "approved"), active: status === "approved" },
        { label: t("bons.cards.rejected"), value: String(query.data?.filter((b) => b.status === "rejected").length ?? "—"), icon: Package, tone: "danger", onClick: () => setStatus(status === "rejected" ? "" : "rejected"), active: status === "rejected" },
      ]}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder={t("bons.search")}
    >
      <DataTable
        columns={columns}
        data={rows}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.id}
        onRowClick={(row) => navigate(`/ppic/bons/${row.id}`)}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("bons.empty"), noRecordsDescription: t("bons.emptyHint") }}
      />
    </PageShell>
  );
}
