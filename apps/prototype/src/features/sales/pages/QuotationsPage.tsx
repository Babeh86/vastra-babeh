/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { CheckCircle, Clock, Hourglass, Plus, Trophy } from "@phosphor-icons/react";
import { Badge, Button, Code, DataTable, DateValue, Money, PageShell, RowActions, Status, type DataTableColumn } from "@ozwals/ui";
import { toast } from "sonner";
import { userQueries } from "@/features/master/master.api";
import { QUOTATION_STATUSES, useQuotationAction, useQuotations, useQuotationSummary, type Quotation, type QuotationKind, type QuotationStatus } from "../sales.api";
import { useCustomers, useSalesLabels, useSalesRole } from "../lib";
import { NewQuotationDialog } from "../components/NewQuotationDialog";

type Tab = "all" | QuotationStatus | "expired";
const selectClass = "h-[var(--control-h-sm)] rounded-[var(--radius-input)] border border-border bg-surface px-2 text-sm";

export function QuotationsPage() {
  const { t } = useTranslation("sales");
  const navigate = useNavigate();
  const labels = useSalesLabels();
  const role = useSalesRole();
  const customers = useCustomers();
  const users = userQueries.useLookup().data?.rows ?? [];
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<"" | QuotationKind>("");
  const [salesId, setSalesId] = useState("");
  const [creating, setCreating] = useState(false);
  const action = useQuotationAction();
  const summary = useQuotationSummary().data;
  const query = useQuotations({
    q: search,
    filter: { status: tab === "all" || tab === "expired" ? "" : tab, expired: tab === "expired" ? "1" : "", kind, salesId },
    sort: [{ field: "createdAt", direction: "desc" }],
  });
  const rows = useMemo(() => query.data?.rows ?? [], [query.data]);
  const salesPeople = useMemo(() => [...new Map(rows.map((r) => [r.salesId, r.salesName])).entries()], [rows]);

  const columns = useMemo<DataTableColumn<Quotation>[]>(
    () => [
      {
        id: "number",
        header: t("columns.number"),
        cell: ({ row }) => (
          <div className="flex flex-col gap-1">
            <Code value={row.original.displayNumber} />
            <span className="text-xs text-muted-foreground">{t(`kind.${row.original.kind}`)}</span>
          </div>
        ),
      },
      { id: "customer", header: t("columns.customer"), cell: ({ row }) => <span className="font-medium">{customers.nameOf(row.original.customerId)}</span> },
      { id: "total", header: t("columns.total"), meta: { align: "end" }, cell: ({ row }) => <Money value={row.original.totals.total} weight="medium" /> },
      {
        id: "status",
        header: t("columns.status"),
        cell: ({ row }) => (
          <span className="inline-flex flex-wrap items-center gap-1">
            <Status status={labels.status(row.original.status)} />
            {row.original.expired ? <Badge variant="warning">{t("expired")}</Badge> : null}
            {row.original.status === "won" ? <Badge variant="outline">{row.original.order ? row.original.order.number : t("awaitingSo")}</Badge> : null}
          </span>
        ),
      },
      { id: "sales", header: t("columns.sales"), meta: { hideBelow: "lg" }, cell: ({ row }) => <span className="text-sm">{row.original.salesName}</span> },
      { id: "date", header: t("columns.date"), meta: { hideBelow: "md" }, cell: ({ row }) => <DateValue value={row.original.date} /> },
      { id: "valid", header: t("columns.validUntil"), meta: { hideBelow: "lg" }, cell: ({ row }) => <DateValue value={row.original.validUntil} tone={row.original.expired ? "danger" : "muted"} /> },
      {
        id: "actions",
        header: "",
        cell: ({ row }) =>
          role.canWrite ? (
            <RowActions
              menuLabel={t("actions.menu")}
              actions={[
                { id: "open", label: t("actions.open"), onSelect: () => navigate(`/sales/quotations/${row.original.id}`) },
                {
                  id: "duplicate",
                  label: t("actions.duplicate"),
                  onSelect: () =>
                    action.mutate(
                      { id: row.original.id, action: "duplicate" },
                      {
                        onSuccess: (q) => {
                          toast.success(t("toast.duplicated", { number: q.displayNumber }));
                          navigate(`/sales/quotations/${q.id}`);
                        },
                      },
                    ),
                },
              ]}
            />
          ) : null,
      },
    ],
    [t, customers, labels, role.canWrite, navigate, action],
  );

  const tabs: { id: Tab; label: string }[] = [{ id: "all", label: t("tabs.all") }, ...QUOTATION_STATUSES.map((s) => ({ id: s as Tab, label: t(`status.${s}`) })), { id: "expired", label: t("expired") }];

  return (
    <PageShell
      title={t("title")}
      action={
        role.canWrite ? (
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus />
            {t("new.button")}
          </Button>
        ) : undefined
      }
      cards={[
        { label: t("cards.open"), value: summary ? <Money value={summary.openValue} /> : "—", icon: Hourglass, tone: "info", onClick: () => setTab("negotiation"), active: tab === "negotiation" },
        { label: t("cards.winRate"), value: summary ? `${summary.winRate}%` : "—", icon: Trophy, tone: "success", onClick: () => setTab("won"), active: tab === "won" },
        { label: t("cards.waitingApproval"), value: String(summary?.waitingApproval ?? "—"), icon: CheckCircle, tone: "warning", onClick: () => setTab("waiting_approval"), active: tab === "waiting_approval" },
        { label: t("cards.expired"), value: String(summary?.expired ?? "—"), icon: Clock, tone: "danger", onClick: () => setTab("expired"), active: tab === "expired" },
      ]}
      tabs={tabs}
      activeTab={tab}
      onTabChange={(id) => setTab(id as Tab)}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder={t("search")}
      filterBar={
        <div className="flex flex-wrap gap-2">
          <select aria-label={t("columns.kind")} value={kind} onChange={(e) => setKind(e.target.value as "" | QuotationKind)} className={selectClass}>
            <option value="">{t("filter.allKinds")}</option>
            <option value="customer">{t("kind.customer")}</option>
            <option value="engineering">{t("kind.engineering")}</option>
          </select>
          {role.canApprove ? (
            <select aria-label={t("columns.sales")} value={salesId} onChange={(e) => setSalesId(e.target.value)} className={selectClass}>
              <option value="">{t("filter.allSales")}</option>
              {(salesPeople.length ? salesPeople : users.map((u) => [u.id, u.name] as [string, string])).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      }
    >
      <DataTable
        columns={columns}
        data={rows}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.id}
        onRowClick={(row) => navigate(`/sales/quotations/${row.id}`)}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("empty.title"), noRecordsDescription: t("empty.description") }}
      />
      <NewQuotationDialog open={creating} onClose={() => setCreating(false)} />
    </PageShell>
  );
}
