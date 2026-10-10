/**
 * @floorplan P-03 — A queue of work waiting on someone.
 * @reference /design/floorplans/worklist
 *
 * Notifikasi & kotak approval (011): satu tempat untuk semua yang menunggu keputusanmu.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Bell,
  CheckCircle,
  CurrencyCircleDollar,
  Package,
  WarningCircle,
} from "@phosphor-icons/react";
import {
  Button,
  Code,
  DataTable,
  DateValue,
  Money,
  PageShell,
  Status,
  Surface,
  type DataTableColumn,
  type StatusDescriptor,
} from "@ozwals/ui";
import {
  useApprovals,
  useMarkRead,
  useNotifications,
  type Approval,
  type Notification,
  type NotificationKind,
} from "../dashboard.api";

type Tab = "queue" | "approvals";

const KIND_TONE: Record<NotificationKind, StatusDescriptor["tone"]> = {
  approval: "warning",
  stock_min: "danger",
  due_soon: "warning",
  transfer: "info",
  machine_down: "danger",
  po_late: "warning",
};

export function NotificationsPage() {
  const { t } = useTranslation("dashboard");
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("queue");
  const notifications = useNotifications().data ?? [];
  const approvals = useApprovals().data ?? [];
  const markRead = useMarkRead();

  const unread = notifications.filter((n) => !n.read).length;

  const noticeColumns = useMemo<DataTableColumn<Notification>[]>(
    () => [
      {
        id: "kind",
        header: t("notice.kind"),
        cell: ({ row }) => (
          <Status
            status={{
              id: row.original.kind,
              label: t(`kind.${row.original.kind}`),
              tone: KIND_TONE[row.original.kind],
            }}
          />
        ),
      },
      { id: "ref", header: t("notice.ref"), cell: ({ row }) => <Code value={row.original.ref} /> },
      {
        id: "at",
        header: t("notice.at"),
        cell: ({ row }) => <DateValue value={row.original.at} kind="instant" relative />,
      },
      {
        id: "read",
        header: t("notice.state"),
        cell: ({ row }) =>
          row.original.read ? (
            <span className="text-muted-foreground">{t("notice.read")}</span>
          ) : (
            <span className="font-medium text-primary">{t("notice.unread")}</span>
          ),
      },
    ],
    [t],
  );

  const approvalColumns = useMemo<DataTableColumn<Approval>[]>(
    () => [
      {
        id: "kind",
        header: t("approval.kind"),
        cell: ({ row }) => t(`approvalKind.${row.original.kind}`),
      },
      {
        id: "doc",
        header: t("approval.doc"),
        cell: ({ row }) => <Code value={row.original.docNumber} />,
      },
      {
        id: "requester",
        header: t("approval.requester"),
        cell: ({ row }) => row.original.requester,
      },
      {
        id: "amount",
        header: t("approval.amount"),
        meta: { align: "end" },
        cell: ({ row }) =>
          row.original.amount ? (
            <Money value={row.original.amount} />
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      {
        id: "at",
        header: t("notice.at"),
        meta: { hideBelow: "md" },
        cell: ({ row }) => <DateValue value={row.original.at} kind="instant" relative />,
      },
    ],
    [t],
  );

  return (
    <PageShell
      title={t("notifications.title")}
      action={
        <Button
          size="sm"
          variant="outline"
          disabled={markRead.isPending || unread === 0}
          onClick={() =>
            markRead.mutate(undefined, {
              onSuccess: () => toast.success(t("notifications.allRead")),
            })
          }
        >
          <CheckCircle /> {t("notifications.markAll")}
        </Button>
      }
      tabs={[
        { id: "queue", label: t("notifications.queue"), count: unread },
        { id: "approvals", label: t("notifications.approvals"), count: approvals.length },
      ]}
      activeTab={tab}
      onTabChange={(id) => setTab(id as Tab)}
      cards={[
        {
          label: t("notifications.cards.unread"),
          value: String(unread),
          icon: Bell,
          tone: unread ? "warning" : "success",
        },
        {
          label: t("notifications.cards.approvals"),
          value: String(approvals.length),
          icon: WarningCircle,
          tone: approvals.length ? "warning" : "neutral",
        },
        {
          label: t("notifications.cards.stockMin"),
          value: String(notifications.filter((n) => n.kind === "stock_min").length),
          icon: Package,
          tone: "danger",
        },
        {
          label: t("notifications.cards.due"),
          value: String(notifications.filter((n) => n.kind === "due_soon").length),
          icon: CurrencyCircleDollar,
          tone: "warning",
        },
      ]}
    >
      <Surface padding="none">
        {tab === "queue" ? (
          <DataTable
            columns={noticeColumns}
            data={notifications}
            getRowId={(row) => row.id}
            bordered={false}
            onRowClick={(row) => navigate(row.href)}
            labels={{
              noRecordsTitle: t("notifications.empty"),
              noRecordsDescription: t("notifications.emptyHint"),
            }}
          />
        ) : (
          <DataTable
            columns={approvalColumns}
            data={approvals}
            getRowId={(row) => row.id}
            bordered={false}
            onRowClick={(row) => navigate(row.href)}
            labels={{
              noRecordsTitle: t("approvals.empty"),
              noRecordsDescription: t("approvals.emptyHint"),
            }}
          />
        )}
      </Surface>
    </PageShell>
  );
}
