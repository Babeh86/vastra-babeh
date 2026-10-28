/**
 * @floorplan P-04 — One thing, with its sections.
 * @reference /design/floorplans/object-page
 *
 * PPIC — Detail Order Request: BOM multi-level, routing, dan hasil MRP.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, ListChecks, Play } from "@phosphor-icons/react";
import {
  Button,
  Code,
  DataTable,
  DateValue,
  PageShell,
  Qty,
  Status,
  Surface,
  type DataTableColumn,
} from "@ozwals/ui";
import { LoadingState, ErrorState, MessageStrip } from "@ozwals/platform-ui";
import { useHasPermission } from "@ozwals/auth";
import { useFormatters } from "@ozwals/utils";
import { useOrderRequest, usePlanOrderRequest, useRevisions, useRunMrp, type BomLine, type RoutingOp } from "../ppic.api";
import { usePpicLabels } from "../lib";
import { BomEditor } from "../components/BomEditor";
import { RoutingEditor } from "../components/RoutingEditor";

type Tab = "bom" | "routing" | "mrp" | "revisions";

export function PpicOrderRequestPage() {
  const { t } = useTranslation("ppic");
  const navigate = useNavigate();
  const { id } = useParams();
  const labels = usePpicLabels();
  const { formatDate, formatTime } = useFormatters();
  const canWriteBom = useHasPermission("ppic.bom.write");
  const canWriteRouting = useHasPermission("ppic.routing.write");
  const query = useOrderRequest(id);
  const revisions = useRevisions(id);
  const plan = usePlanOrderRequest();
  const mrp = useRunMrp();
  const [tab, setTab] = useState<Tab>("bom");

  if (query.isPending) return <LoadingState variant="page" />;
  if (query.isError || !query.data) return <ErrorState title={t("detail.notFound")} />;

  const r = query.data;
  const shortageLines = r.bom.filter((l) => Number(l.shortage) > 0);

  const bomColumns: DataTableColumn<BomLine>[] = [
    {
      id: "name",
      header: t("bom.name"),
      cell: ({ row }) => (
        <span
          style={{ paddingLeft: row.original.level * 16 }}
          className="inline-flex items-center gap-2"
        >
          {row.original.level > 0 ? (
            <span aria-hidden className="inline-block size-2 border-b border-l border-border" />
          ) : null}
          <span className="font-medium">{row.original.name}</span>
        </span>
      ),
    },
    { id: "code", header: t("bom.code"), cell: ({ row }) => <Code value={row.original.code} /> },
    { id: "type", header: t("bom.type"), cell: ({ row }) => t(`bomType.${row.original.type}`) },
    {
      id: "qtyPer",
      header: t("bom.qtyPer"),
      meta: { align: "end" },
      cell: ({ row }) => <Qty value={row.original.qtyPer} uom={row.original.uom} />,
    },
    {
      id: "scrap",
      header: t("bom.scrap"),
      meta: { align: "end" },
      cell: ({ row }) => (Number(row.original.scrapPct) ? `${row.original.scrapPct}%` : "—"),
    },
    {
      id: "onHand",
      header: t("bom.onHand"),
      meta: { align: "end" },
      cell: ({ row }) => <Qty value={row.original.onHand} />,
    },
    {
      id: "reserved",
      header: t("bom.reserved"),
      meta: { align: "end", hideBelow: "md" },
      cell: ({ row }) => (Number(row.original.reserved) > 0 ? <Qty value={row.original.reserved} /> : <span className="text-muted-foreground">—</span>),
    },
    {
      id: "safety",
      header: t("bom.safetyStock"),
      meta: { align: "end", hideBelow: "lg" },
      cell: ({ row }) => (row.original.type === "buy" ? <Qty value={row.original.safetyStock} /> : <span className="text-muted-foreground">—</span>),
    },
    {
      id: "shortage",
      header: t("bom.net"),
      meta: { align: "end" },
      cell: ({ row }) =>
        Number(row.original.net) > 0 ? (
          <Qty value={row.original.net} tone="danger" weight="medium" />
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "orderQty",
      header: t("bom.orderQty"),
      meta: { align: "end", hideBelow: "md" },
      cell: ({ row }) =>
        Number(row.original.orderQty) > 0 ? (
          <span className="tabular-nums">
            {row.original.orderQty}
            {Number(row.original.minOrderQty) > 1 ? <span className="text-xs text-muted-foreground">{t("bom.moq", { qty: row.original.minOrderQty })}</span> : null}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "poLatest",
      header: t("bom.poLatest"),
      cell: ({ row }) =>
        row.original.poLatest ? (
          <div className="flex flex-col">
            <DateValue value={row.original.poLatest} />
            <span className={row.original.daysToOrder < 0 ? "text-xs text-danger" : "text-xs text-muted-foreground"}>
              {t("bom.daysToOrder", { days: row.original.daysToOrder })}
            </span>
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
  ];

  const routingColumns: DataTableColumn<RoutingOp>[] = [
    {
      id: "seq",
      header: t("routing.seq"),
      meta: { align: "end" },
      cell: ({ row }) => String(row.original.seq),
    },
    {
      id: "name",
      header: t("routing.op"),
      cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
    },
    { id: "machine", header: t("routing.machine"), cell: ({ row }) => row.original.machineName },
    {
      id: "setup",
      header: t("routing.setup"),
      meta: { align: "end" },
      cell: ({ row }) => <Qty value={row.original.setupMin} uom={t("routing.minBatch")} />,
    },
    {
      id: "run",
      header: t("routing.run"),
      meta: { align: "end" },
      cell: ({ row }) => <Qty value={row.original.runMinPerUnit} uom={t("routing.minUnit")} />,
    },
    {
      id: "operators",
      header: t("routing.operators"),
      meta: { align: "end" },
      cell: ({ row }) => String(row.original.operators),
    },
    {
      id: "load",
      header: t("routing.load"),
      meta: { align: "end" },
      cell: ({ row }) => (
        <span className={row.original.bottleneck ? "font-medium text-danger" : undefined}>
          {row.original.loadHours} {t("routing.hours")}{" "}
          {row.original.bottleneck ? `· ${t("routing.bottleneck")}` : ""}
        </span>
      ),
    },
  ];

  return (
    <PageShell
      variant="detail"
      title={r.number}
      action={
        canWriteBom ? (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => navigate("/ppic/order-requests")}>
              <ArrowLeft /> {t("detail.back")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={mrp.isPending}
              onClick={() => mrp.mutate(r.id, { onSuccess: (next) => toast.success(next.shortageCount > 0 ? t("detail.mrpShort", { count: next.shortageCount }) : t("detail.mrpReady")) })}
            >
              <ListChecks /> {t("detail.runMrp")}
            </Button>
            <Button
              size="sm"
              disabled={plan.isPending}
              onClick={() => plan.mutate(r.id, { onSuccess: () => toast.success(t("detail.planned")) })}
            >
              <Play /> {t("detail.release")}
            </Button>
          </div>
        ) : undefined
      }
      cards={[
        { label: t("detail.customer"), value: r.customerName, icon: ListChecks },
        { label: t("detail.product"), value: r.productName },
        { label: t("detail.qty"), value: <Qty value={r.qty} align="start" weight="medium" /> },
        { label: t("detail.due"), value: <DateValue value={r.dueDate} />, tone: "info" },
      ]}
      tabs={[
        { id: "bom", label: t("tabs.bom"), count: r.bom.length },
        { id: "routing", label: t("tabs.routing"), count: r.routing.length },
        { id: "mrp", label: t("tabs.mrp"), count: shortageLines.length },
        { id: "revisions", label: t("tabs.revisions"), count: revisions.data?.length },
      ]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as Tab)}
    >
      <div className="space-y-4">
        {(plan.error || mrp.error) ? (
          <MessageStrip tone="danger">{(plan.error ?? mrp.error)?.message}</MessageStrip>
        ) : null}
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <Status status={labels.request(r.status)} />
          <span className="text-muted-foreground">
            {t("detail.so")}: {r.soNumber}
          </span>
        </div>

        {tab === "bom" ? (
          canWriteBom ? (
            <BomEditor key={`${r.id}-bom-${r.bomRevision}`} order={r} canWrite />
          ) : (
            <DataTable columns={bomColumns} data={r.bom} getRowId={(row) => row.id} bordered={false} />
          )
        ) : tab === "routing" ? (
          canWriteRouting ? (
            <RoutingEditor key={`${r.id}-rt-${r.routingRevision}`} order={r} canWrite />
          ) : (
            <DataTable columns={routingColumns} data={r.routing} getRowId={(row) => row.id} bordered={false} />
          )
        ) : tab === "mrp" ? (
          <Surface className="p-4">
            <p className="text-sm text-muted-foreground">
              {shortageLines.length > 0
                ? t("mrp.summary", { count: shortageLines.length })
                : t("mrp.allReady")}
            </p>
            <div className="mt-3">
              <DataTable
                columns={bomColumns.filter(
                  (c) =>
                    c.id !== undefined &&
                    ["name", "code", "qtyPer", "onHand", "reserved", "safety", "shortage", "orderQty", "poLatest"].includes(c.id),
                )}
                data={shortageLines}
                getRowId={(row) => row.id}
                bordered={false}
                labels={{ noRecordsTitle: t("mrp.none"), noRecordsDescription: t("mrp.noneHint") }}
              />
            </div>
          </Surface>
        ) : (
          <Surface className="p-4">
            {!revisions.data?.length ? (
              <p className="text-sm text-muted-foreground">{t("revisions.empty")}</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {revisions.data.map((rev) => (
                  <li key={rev.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2 last:border-0">
                    <span className="font-medium">
                      {`${t(`revisions.kind.${rev.kind}`)} · R${rev.revision}`}
                    </span>
                    <span className="text-muted-foreground">
                      {formatDate(rev.at)} {formatTime(rev.at)} · {rev.by}
                      {rev.note ? ` · ${rev.note}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Surface>
        )}
      </div>
    </PageShell>
  );
}
