/**
 * @floorplan P-02 — Find one among many, then act on it.
 * @reference /design/floorplans/list-report
 *
 * Audit trail (011): siapa, kapan, apa — tidak bisa diubah atau dihapus.
 */
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ClockCounterClockwise } from "@phosphor-icons/react";
import { DataTable, DateValue, PageShell, type DataTableColumn } from "@ozwals/ui";
import { useAudit, type AuditEntry } from "../dashboard.api";

export function AuditPage() {
  const { t } = useTranslation("dashboard");
  const [search, setSearch] = useState("");
  const query = useAudit(search);

  const columns = useMemo<DataTableColumn<AuditEntry>[]>(
    () => [
      {
        id: "at",
        header: t("audit.at"),
        cell: ({ row }) => <DateValue value={row.original.at} kind="instant" />,
      },
      {
        id: "actor",
        header: t("audit.actor"),
        cell: ({ row }) => <span className="font-medium">{row.original.actor}</span>,
      },
      {
        id: "action",
        header: t("audit.action"),
        cell: ({ row }) =>
          t(`auditAction.${row.original.action}`, { defaultValue: row.original.action }),
      },
      { id: "document", header: t("audit.document"), cell: ({ row }) => row.original.document },
      {
        id: "from",
        header: t("audit.from"),
        cell: ({ row }) => row.original.from ?? <span className="text-muted-foreground">—</span>,
      },
      {
        id: "to",
        header: t("audit.to"),
        cell: ({ row }) => row.original.to ?? <span className="text-muted-foreground">—</span>,
      },
    ],
    [t],
  );

  return (
    <PageShell
      title={t("audit.title")}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder={t("audit.search")}
      cards={[
        {
          label: t("audit.cards.entries"),
          value: String(query.data?.length ?? "—"),
          icon: ClockCounterClockwise,
        },
      ]}
    >
      <DataTable
        columns={columns}
        data={query.data ?? []}
        isLoading={query.isPending}
        isError={query.isError}
        getRowId={(row) => row.id}
        enablePagination
        bordered={false}
        labels={{ noRecordsTitle: t("audit.empty"), noRecordsDescription: t("audit.emptyHint") }}
      />
    </PageShell>
  );
}
