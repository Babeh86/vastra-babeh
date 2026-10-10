/**
 * @floorplan P-03 — A queue of work waiting on someone.
 * @reference /design/floorplans/worklist
 *
 * Accounting — Reimbursement: ajuan karyawan → approval atasan → bayar.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { CheckCircle, XCircle, Money as MoneyIcon } from "@phosphor-icons/react";
import {
  Button,
  Code,
  DataTable,
  DateValue,
  Money,
  PageShell,
  Status,
  type DataTableColumn,
} from "@ozwals/ui";
import { useHasPermission } from "@ozwals/auth";
import { useReimbursementAction, useReimbursements, type Reimbursement } from "../accounting.api";
import { useAccountingLabels } from "../lib";

export function ReimbursementsPage() {
  const { t } = useTranslation("accounting");
  const labels = useAccountingLabels();
  const canApprove = useHasPermission("reimbursement.claim.write");
  const canPay = useHasPermission("accounting.reimbursement.write");
  const [search, setSearch] = useState("");
  const query = useReimbursements({
    q: search,
    sort: [{ field: "submittedAt", direction: "desc" }],
  });
  const action = useReimbursementAction();

  const columns = useMemo<DataTableColumn<Reimbursement>[]>(
    () => [
      {
        id: "number",
        header: t("columns.number"),
        cell: ({ row }) => <Code value={row.original.number} />,
      },
      {
        id: "employee",
        header: t("reimb.employee"),
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{row.original.employeeName}</span>
            <span className="text-xs text-muted-foreground">{row.original.category}</span>
          </div>
        ),
      },
      {
        id: "date",
        header: t("reimb.date"),
        cell: ({ row }) => <DateValue value={row.original.submittedAt} />,
      },
      {
        id: "amount",
        header: t("reimb.amount"),
        meta: { align: "end" },
        cell: ({ row }) => <Money value={row.original.amount} weight="medium" />,
      },
      {
        id: "status",
        header: t("columns.status"),
        cell: ({ row }) => <Status status={labels.reimbursement(row.original.status)} />,
      },
      {
        id: "actions",
        header: "",
        cell: ({ row }) => {
          const r = row.original;
          if (r.status === "submitted" && canApprove)
            return (
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={action.isPending}
                  onClick={() =>
                    action.mutate(
                      { id: r.id, action: "approve" },
                      { onSuccess: () => toast.success(t("reimb.approved")) },
                    )
                  }
                >
                  <CheckCircle /> {t("reimb.approve")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={action.isPending}
                  onClick={() =>
                    action.mutate(
                      { id: r.id, action: "reject" },
                      { onSuccess: () => toast.success(t("reimb.rejected")) },
                    )
                  }
                >
                  <XCircle /> {t("reimb.reject")}
                </Button>
              </div>
            );
          if (r.status === "approved" && canPay)
            return (
              <Button
                size="sm"
                disabled={action.isPending}
                onClick={() =>
                  action.mutate(
                    { id: r.id, action: "pay" },
                    { onSuccess: () => toast.success(t("reimb.paid")) },
                  )
                }
              >
                <MoneyIcon /> {t("reimb.pay")}
              </Button>
            );
          return null;
        },
      },
    ],
    [t, labels, canApprove, canPay, action],
  );

  return (
    <PageShell
      title={t("reimb.title")}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder={t("reimb.search")}
      cards={[
        {
          label: t("reimb.cards.submitted"),
          value: String(query.data?.rows.filter((r) => r.status === "submitted").length ?? "—"),
          icon: MoneyIcon,
          tone: "warning",
        },
        {
          label: t("reimb.cards.approved"),
          value: String(query.data?.rows.filter((r) => r.status === "approved").length ?? "—"),
          icon: CheckCircle,
          tone: "info",
        },
        {
          label: t("reimb.cards.paid"),
          value: String(query.data?.rows.filter((r) => r.status === "paid").length ?? "—"),
          icon: MoneyIcon,
          tone: "success",
        },
      ]}
    >
      <DataTable
        columns={columns}
        data={query.data?.rows ?? []}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.id}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("reimb.empty"), noRecordsDescription: t("reimb.emptyHint") }}
      />
    </PageShell>
  );
}
