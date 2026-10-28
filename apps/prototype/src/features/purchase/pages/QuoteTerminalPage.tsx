/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * Pembelian — Terminal penawaran vendor: semua permintaan yang sedang mencari penawaran, satu baris
 * per judul permintaan. Klik kartu untuk memfilter, klik baris untuk membuka terminal.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { CheckCircle, FileText, Hourglass, Repeat, ShoppingCart } from "@phosphor-icons/react";
import { Badge, Code, DataTable, DateValue, PageShell, Status, type DataTableColumn } from "@ozwals/ui";
import { useQuoteRequests, type QuoteRequestRow } from "../quote-terminal.api";

type Tab = "all" | "waiting" | "received" | "negotiation" | "ready" | "ordered";

/** Status terminal diturunkan dari putaran + penawaran + PO. */
function stageOf(r: QuoteRequestRow): Exclude<Tab, "all"> {
  if (r.poNumber) return "ordered";
  if (r.quoteCount === 0) return "waiting";
  if (r.round >= 1) return "negotiation";
  if (r.roundStatus === "closed") return "ready";
  return "received";
}

const STAGE_TONE: Record<Exclude<Tab, "all">, "neutral" | "info" | "warning" | "success"> = {
  waiting: "neutral",
  received: "info",
  negotiation: "warning",
  ready: "success",
  ordered: "success",
};

export function QuoteTerminalPage() {
  const { t } = useTranslation("purchase");
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const query = useQuoteRequests({ q: search });
  const rows = useMemo(() => query.data?.rows ?? [], [query.data]);

  const counts = useMemo(() => {
    const base = { waiting: 0, received: 0, negotiation: 0, ready: 0, ordered: 0 };
    for (const r of rows) base[stageOf(r)] += 1;
    return base;
  }, [rows]);

  const shown = useMemo(() => (tab === "all" ? rows : rows.filter((r) => stageOf(r) === tab)), [rows, tab]);

  const columns = useMemo<DataTableColumn<QuoteRequestRow>[]>(
    () => [
      {
        id: "request",
        header: t("terminal.columns.request"),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <Code value={row.original.number} />
            <span className="text-xs text-muted-foreground">{row.original.title}</span>
          </div>
        ),
      },
      { id: "destination", header: t("terminal.columns.destination"), meta: { hideBelow: "md" }, cell: ({ row }) => row.original.destinationLabel },
      { id: "items", header: t("terminal.columns.items"), meta: { align: "end", hideBelow: "sm" }, cell: ({ row }) => String(row.original.itemCount) },
      {
        id: "quotes",
        header: t("terminal.columns.quotes"),
        meta: { align: "end" },
        cell: ({ row }) => (
          <span className={row.original.quoteCount ? "font-medium" : "text-muted-foreground"}>{row.original.quoteCount}</span>
        ),
      },
      {
        id: "round",
        header: t("terminal.columns.round"),
        cell: ({ row }) => (
          <Badge variant={row.original.round ? "warning" : "neutral"} size="compact">
            {row.original.round ? t("terminal.roundN", { n: row.original.round }) : t("terminal.roundInitial")}
          </Badge>
        ),
      },
      {
        id: "expires",
        header: t("terminal.columns.expires"),
        meta: { hideBelow: "lg" },
        cell: ({ row }) =>
          row.original.roundStatus === "open" && row.original.expiresAt ? (
            <DateValue value={row.original.expiresAt} kind="instant" />
          ) : (
            <span className="text-muted-foreground">{t("terminal.closed")}</span>
          ),
      },
      {
        id: "stage",
        header: t("terminal.columns.stage"),
        cell: ({ row }) => {
          const stage = stageOf(row.original);
          return (
            <div className="flex flex-col gap-0.5">
              <Status status={{ id: stage, label: t(`terminal.stage.${stage}`), tone: STAGE_TONE[stage] }} />
              {row.original.poNumber ? <Code value={row.original.poNumber} /> : null}
            </div>
          );
        },
      },
    ],
    [t],
  );

  return (
    <PageShell
      title={t("terminal.title")}
      cards={[
        { label: t("terminal.cards.waiting"), value: String(counts.waiting), icon: Hourglass, onClick: () => setTab(tab === "waiting" ? "all" : "waiting"), active: tab === "waiting" },
        { label: t("terminal.cards.received"), value: String(counts.received), icon: FileText, tone: "info", onClick: () => setTab(tab === "received" ? "all" : "received"), active: tab === "received" },
        { label: t("terminal.cards.negotiation"), value: String(counts.negotiation), icon: Repeat, tone: "warning", onClick: () => setTab(tab === "negotiation" ? "all" : "negotiation"), active: tab === "negotiation" },
        { label: t("terminal.cards.ready"), value: String(counts.ready), icon: CheckCircle, tone: "success", onClick: () => setTab(tab === "ready" ? "all" : "ready"), active: tab === "ready" },
        { label: t("terminal.cards.ordered"), value: String(counts.ordered), icon: ShoppingCart, onClick: () => setTab(tab === "ordered" ? "all" : "ordered"), active: tab === "ordered" },
      ]}
      tabs={[
        { id: "all", label: t("terminal.tabs.all"), count: rows.length },
        { id: "waiting", label: t("terminal.stage.waiting"), count: counts.waiting },
        { id: "received", label: t("terminal.stage.received"), count: counts.received },
        { id: "negotiation", label: t("terminal.stage.negotiation"), count: counts.negotiation },
        { id: "ready", label: t("terminal.stage.ready"), count: counts.ready },
        { id: "ordered", label: t("terminal.stage.ordered"), count: counts.ordered },
      ]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as Tab)}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder={t("terminal.search")}
    >
      <DataTable
        columns={columns}
        data={shown}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.requestId}
        onRowClick={(row) => navigate(`/purchase/quotes/${row.requestId}`)}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("terminal.empty"), noRecordsDescription: t("terminal.emptyHint") }}
      />
    </PageShell>
  );
}
