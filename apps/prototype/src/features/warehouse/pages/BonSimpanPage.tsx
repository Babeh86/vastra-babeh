/**
 * @floorplan P-04 — One record, in full, with everything that hangs off it.
 * @reference /design/floorplans/object-page
 *
 * Warehouse — detail Bon Simpan (013): item, status, dan penerima. Warehouse cabang menerima
 * barang jadi (stok FG masuk, penerima dicatat otomatis); PPIC hanya dapat melihat.
 */
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, FileText } from "@phosphor-icons/react";
import { Button, Code, DataTable, DateValue, FieldGroup, PageLayout, Qty, Section, Status, type DataTableColumn } from "@ozwals/ui";
import { ErrorState, LoadingState } from "@ozwals/platform-ui";
import { useHasPermission } from "@ozwals/auth";
import { useWarehouseRefs } from "@/features/inventory/lib";
import { useFormatters } from "@ozwals/utils";
import { useBonSimpanDetail, useBonSimpanReceive, type BonLine } from "../warehouse.api";

export function BonSimpanPage() {
  const { t } = useTranslation("warehouse");
  const navigate = useNavigate();
  const { id } = useParams();
  const refs = useWarehouseRefs();
  const { formatDate, formatTime } = useFormatters();
  const canReceive = useHasPermission("warehouse.movement.write");
  const query = useBonSimpanDetail(id);
  const receive = useBonSimpanReceive();

  if (query.isPending) return <LoadingState variant="page" />;
  if (query.isError || !query.data) return <ErrorState title={t("tasks.detail.notFound")} />;
  const bon = query.data;

  const columns: DataTableColumn<BonLine>[] = [
    { id: "code", header: t("tasks.detail.code"), cell: ({ row }) => <Code value={row.original.partCode} /> },
    { id: "part", header: t("tasks.detail.part"), cell: ({ row }) => <span className="font-medium">{row.original.partName}</span> },
    { id: "qty", header: t("tasks.detail.qty"), meta: { align: "end" }, cell: ({ row }) => <Qty value={row.original.qty} /> },
  ];

  const tone = bon.status === "received" ? "success" : bon.status === "approved" ? "info" : "warning";

  return (
    <PageLayout
      title={bon.number}
      headerActions={
        <div className="flex items-center gap-2">
          <Status status={{ id: bon.status, label: t(`tasks.bsStatus.${bon.status}`), tone }} />
          <Button size="sm" variant="ghost" onClick={() => navigate(-1)}>
            <ArrowLeft /> {t("back")}
          </Button>
        </div>
      }
      footerActions={
        canReceive && bon.status === "approved" ? (
          <Button
            size="sm"
            disabled={receive.isPending}
            onClick={() =>
              receive.mutate(bon.id, {
                onSuccess: () => toast.success(t("tasks.received")),
                onError: (e) => toast.error(e.message),
              })
            }
          >
            {t("tasks.receive")}
          </Button>
        ) : null
      }
    >
      <div className="space-y-6">
        <Section id="head" title={t("tasks.detail.summary")}>
          <FieldGroup
            columns={4}
            fields={[
              { id: "wo", label: t("tasks.wo"), value: <Code value={bon.woNumber} /> },
              { id: "project", label: t("tasks.project"), value: <Code value={bon.projectNumber} /> },
              { id: "branch", label: t("tasks.branch"), value: refs.branchName(bon.branchId) },
              { id: "store", label: t("tasks.store"), value: t(`inventory:stores.${bon.store}`) },
              { id: "created", label: t("tasks.detail.createdAt"), value: <DateValue value={bon.createdAt.slice(0, 10)} /> },
              { id: "status", label: t("tasks.status"), value: <Status status={{ id: bon.status, label: t(`tasks.bsStatus.${bon.status}`), tone }} /> },
            ]}
          />
        </Section>

        <Section id="lines" title={t("tasks.detail.items")}>
          <DataTable columns={columns} data={bon.lines} getRowId={(row) => row.partCode} bordered={false} />
        </Section>

        <Section id="receiver" title={t("tasks.detail.receiver")}>
          {bon.receivedBy ? (
            <p className="text-sm">
              {t("tasks.detail.receivedBy", { name: bon.receivedBy })} · {formatDate(bon.receivedAt ?? "")} {formatTime(bon.receivedAt ?? "")}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">{t("tasks.detail.notReceived")}</p>
          )}
          {!canReceive ? (
            <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
              <FileText /> {t("tasks.detail.readOnly")}
            </p>
          ) : null}
        </Section>
      </div>
    </PageLayout>
  );
}