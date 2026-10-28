/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * Gudang — Retur reject ke vendor: daftar dokumen retur (draft / sudah dikirim).
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { ArrowUUpLeft, Package } from "@phosphor-icons/react";
import { Code, DataTable, DateValue, PageShell, Status, type DataTableColumn } from "@ozwals/ui";
import { useVendorReturns, type VendorReturn } from "../warehouse.api";

type Tab = "" | "draft" | "sent";
const TONE: Record<VendorReturn["status"], "warning" | "success"> = { draft: "warning", sent: "success" };

export function VendorReturnsPage() {
  const { t } = useTranslation("warehouse");
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("");
  const [search, setSearch] = useState("");
  const query = useVendorReturns({ q: search, filter: { status: tab } });
  const rows = useMemo(() => query.data?.rows ?? [], [query.data]);

  const columns = useMemo<DataTableColumn<VendorReturn>[]>(
    () => [
      { id: "number", header: t("vret.number"), cell: ({ row }) => <Code value={row.original.number} /> },
      {
        id: "vendor",
        header: t("vret.vendor"),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{row.original.vendorName}</span>
            <span className="text-xs text-muted-foreground">{t("vret.po", { number: row.original.poNumber })}</span>
          </div>
        ),
      },
      { id: "gr", header: t("vret.gr"), meta: { hideBelow: "md" }, cell: ({ row }) => <Code value={row.original.grNumber} /> },
      { id: "lines", header: t("vret.items"), meta: { align: "end" }, cell: ({ row }) => String(row.original.lines.length) },
      { id: "date", header: t("vret.date"), meta: { hideBelow: "md" }, cell: ({ row }) => <DateValue value={row.original.sentAt ?? row.original.createdAt} /> },
      { id: "status", header: t("vret.statusLabel"), cell: ({ row }) => <Status status={{ id: row.original.status, label: t(`vret.status.${row.original.status}`), tone: TONE[row.original.status] }} /> },
    ],
    [t],
  );

  const draftCount = rows.filter((r) => r.status === "draft").length;

  return (
    <PageShell
      title={t("vret.title")}
      tabs={[
        { id: "", label: t("vret.tabs.all"), count: rows.length },
        { id: "draft", label: t("vret.status.draft"), count: draftCount || undefined },
        { id: "sent", label: t("vret.status.sent") },
      ]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as Tab)}
      cards={[
        { label: t("vret.cards.total"), value: String(rows.length), icon: ArrowUUpLeft, onClick: () => setTab("") },
        { label: t("vret.cards.draft"), value: String(draftCount), icon: Package, tone: "warning", onClick: () => setTab(tab === "draft" ? "" : "draft"), active: tab === "draft" },
        { label: t("vret.cards.fromGr"), value: t("vret.cards.fromGrHint"), icon: Package, onClick: () => navigate("/purchase/receipts") },
      ]}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder={t("vret.search")}
    >
      <DataTable
        columns={columns}
        data={rows}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.id}
        onRowClick={(row) => navigate(`/warehouse/returns/${row.id}`)}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("vret.empty"), noRecordsDescription: t("vret.emptyHint") }}
      />
    </PageShell>
  );
}
