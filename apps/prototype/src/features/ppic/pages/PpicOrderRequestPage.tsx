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
import { LoadingState, ErrorState } from "@ozwals/platform-ui";
import { useHasPermission } from "@ozwals/auth";
import { useOrderRequest, usePlanOrderRequest, type BomLine, type RoutingOp } from "../ppic.api";
import { usePpicLabels } from "../lib";

type Tab = "bom" | "routing" | "mrp";

export function PpicOrderRequestPage() {
  const { t } = useTranslation("ppic");
  const navigate = useNavigate();
  const { id } = useParams();
  const labels = usePpicLabels();
  const canWrite = useHasPermission("ppic.bom.write");
  const query = useOrderRequest(id);
  const plan = usePlanOrderRequest();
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
      id: "shortage",
      header: t("bom.shortage"),
      meta: { align: "end" },
      cell: ({ row }) =>
        Number(row.original.shortage) > 0 ? (
          <Qty value={row.original.shortage} tone="danger" weight="medium" />
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "poLatest",
      header: t("bom.poLatest"),
      cell: ({ row }) =>
        row.original.poLatest ? (
          <DateValue value={row.original.poLatest} />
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
        canWrite ? (
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => navigate("/ppic/order-requests")}>
              <ArrowLeft /> {t("detail.back")}
            </Button>
            <Button
              size="sm"
              disabled={plan.isPending}
              onClick={() =>
                plan.mutate(r.id, { onSuccess: () => toast.success(t("detail.planned")) })
              }
            >
              <Play /> {t("detail.plan")}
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
      ]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as Tab)}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <Status status={labels.request(r.status)} />
          <span className="text-muted-foreground">
            {t("detail.so")}: {r.soNumber}
          </span>
          <span className="text-muted-foreground">
            {r.fromLibrary ? t("detail.fromLibrary") : t("detail.fromEstimate")}
          </span>
        </div>

        {tab === "bom" ? (
          <DataTable
            columns={bomColumns}
            data={r.bom}
            getRowId={(row) => row.id}
            bordered={false}
          />
        ) : tab === "routing" ? (
          <DataTable
            columns={routingColumns}
            data={r.routing}
            getRowId={(row) => row.id}
            bordered={false}
          />
        ) : (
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
                    ["name", "code", "qtyPer", "onHand", "shortage", "poLatest"].includes(c.id),
                )}
                data={shortageLines}
                getRowId={(row) => row.id}
                bordered={false}
                labels={{ noRecordsTitle: t("mrp.none"), noRecordsDescription: t("mrp.noneHint") }}
              />
            </div>
          </Surface>
        )}
      </div>
    </PageShell>
  );
}
