/**
 * Detail satu tugas gudang (003 revisi): picking surat jalan, bons pengambilan/simpan,
 * atau goods receipt. Dibuka dari baris maupun kartu ringkas di layar Tugas gudang.
 */
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { ArrowSquareOut } from "@phosphor-icons/react";
import { Button, Code, DataTable, DateValue, FieldGroup, Money, Qty, Status, type DataTableColumn } from "@ozwals/ui";
import { DetailModal } from "@ozwals/platform-ui";
import { useWarehouseRefs } from "@/features/inventory/lib";
import { usePurchaseOrder, type PurchaseLine } from "@/features/purchase/purchase.api";
import type { BonPengambilan, BonSimpan, WarehouseTask } from "../warehouse.api";

type Line = { partCode: string; partName: string; qty: string; unitCost?: string };

export type TaskSelection =
  | { kind: "task"; task: WarehouseTask }
  | { kind: "bon_pengambilan"; bon: BonPengambilan }
  | { kind: "bon_simpan"; bon: BonSimpan };

export function TaskDetailModal({ selection, onClose }: { selection: TaskSelection | null; onClose: () => void }) {
  const { t } = useTranslation("warehouse");
  const navigate = useNavigate();
  const refs = useWarehouseRefs();
  // Tugas "goods receipt" menunjuk PO: tampilkan PO-nya sebagai pembanding.
  const poId =
    selection?.kind === "task" && selection.task.kind === "receipt"
      ? selection.task.id.replace(/^gr-/, "")
      : undefined;
  const po = usePurchaseOrder(poId).data;

  const lineColumns: DataTableColumn<Line>[] = [
    { id: "code", header: t("tasks.detail.code"), cell: ({ row }) => <Code value={row.original.partCode} /> },
    { id: "part", header: t("tasks.detail.part"), cell: ({ row }) => <span className="font-medium">{row.original.partName}</span> },
    { id: "qty", header: t("tasks.detail.qty"), meta: { align: "end" }, cell: ({ row }) => <Qty value={row.original.qty} /> },
  ];

  const poColumns: DataTableColumn<PurchaseLine>[] = [
    { id: "code", header: t("tasks.detail.code"), cell: ({ row }) => <Code value={row.original.partCode} /> },
    { id: "part", header: t("tasks.detail.part"), cell: ({ row }) => <span className="font-medium">{row.original.partName}</span> },
    { id: "qty", header: t("receipts.poQty"), meta: { align: "end" }, cell: ({ row }) => <Qty value={row.original.qty} uom={row.original.uom} /> },
    { id: "price", header: t("tasks.detail.price"), meta: { align: "end" }, cell: ({ row }) => <Money value={row.original.unitPrice} /> },
    { id: "total", header: t("tasks.detail.total"), meta: { align: "end" }, cell: ({ row }) => <Money value={row.original.total} weight="medium" /> },
  ];

  const lines: Line[] =
    selection?.kind === "bon_pengambilan" || selection?.kind === "bon_simpan" ? selection.bon.lines : [];

  const head = (() => {
    if (!selection) return null;
    if (selection.kind === "task") {
      const task = selection.task;
      return {
        title: task.number,
        description: t(`tasks.kinds.${task.kind}`),
        status: undefined,
        fields: [
          { id: "kind", label: t("tasks.kind"), value: t(`tasks.kinds.${task.kind}`) },
          { id: "label", label: t("tasks.label"), value: task.label },
          { id: "branch", label: t("tasks.branch"), value: refs.branchName(task.branchId) },
          ...(po
            ? [
                { id: "vendor", label: t("receipts.colVendor"), value: po.vendorName },
                { id: "expected", label: t("receipts.poExpected"), value: <DateValue value={po.expectedDate} /> },
                { id: "total", label: t("receipts.poTotal"), value: <Money value={po.total} weight="medium" /> },
              ]
            : []),
        ],
        href: task.href,
      };
    }
    const bon = selection.bon;
    const isBp = selection.kind === "bon_pengambilan";
    const status = isBp ? bon.status : bon.status;
    return {
      title: bon.number,
      description: isBp ? t("tasks.detail.bonPengambilan") : t("tasks.detail.bonSimpan"),
      status: (
        <Status
          status={{
            id: status,
            label: t(isBp ? `tasks.bpStatus.${status}` : `tasks.bsStatus.${status}`),
            tone: status === "approved" || status === "received" ? "success" : status === "rejected" ? "danger" : "warning",
          }}
        />
      ),
      fields: [
        { id: "wo", label: t("tasks.wo"), value: <Code value={bon.woNumber} /> },
        { id: "project", label: t("tasks.project"), value: <Code value={bon.projectNumber} /> },
        { id: "branch", label: t("tasks.branch"), value: refs.branchName(bon.branchId) },
        ...(isBp
          ? [{ id: "by", label: t("tasks.by"), value: (bon as BonPengambilan).requestedBy }]
          : [{ id: "store", label: t("tasks.store"), value: t(`inventory:stores.${(bon as BonSimpan).store}`) }]),
        { id: "created", label: t("tasks.detail.createdAt"), value: <DateValue value={bon.createdAt.slice(0, 10)} /> },
      ],
      href: undefined,
    };
  })();

  return (
    <DetailModal
      open={selection !== null}
      onOpenChange={(open) => !open && onClose()}
      title={head?.title ?? ""}
      description={head?.description}
      status={head?.status}
      size="lg"
      footer={
        head?.href ? (
          <Button size="sm" variant="outline" onClick={() => navigate(head.href!)}>
            <ArrowSquareOut /> {t("tasks.detail.openPage")}
          </Button>
        ) : null
      }
    >
      {head ? (
        <div className="space-y-4">
          <FieldGroup columns={3} fields={head.fields} />
          {po ? (
            <div className="space-y-2">
              <p className="text-sm font-medium">{t("tasks.detail.poLines")}</p>
              <DataTable columns={poColumns} data={po.lines} getRowId={(row) => row.id} bordered={false} />
            </div>
          ) : lines.length ? (
            <DataTable columns={lineColumns} data={lines} getRowId={(row) => row.partCode} bordered={false} />
          ) : (
            <p className="text-sm text-muted-foreground">{t("tasks.detail.noLines")}</p>
          )}
        </div>
      ) : null}
    </DetailModal>
  );
}