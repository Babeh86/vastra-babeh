/**
 * @floorplan P-04 — One record, in full, with everything that hangs off it.
 * @reference /design/floorplans/object-page
 *
 * Customer 360: semua dokumen penjualan satu customer (dalam cakupan cabang user).
 */
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Coins, FileText, Trophy } from "@phosphor-icons/react";
import { Button, DateValue, FieldGroup, Money, PageLayout, Section, StatCard, Status } from "@ozwals/ui";
import { ErrorState, LoadingState } from "@ozwals/platform-ui";
import { useCustomerOverview } from "../orders.api";
import { useCustomers, useOrderLabels, useSalesLabels } from "../lib";

export function CustomerPage() {
  const { id } = useParams();
  const { t } = useTranslation("sales");
  const navigate = useNavigate();
  const customers = useCustomers();
  const q = useSalesLabels();
  const o = useOrderLabels();
  const query = useCustomerOverview(id);
  const c = id ? customers.byId.get(id) : undefined;
  const data = query.data;

  if (query.isPending) return <LoadingState variant="page" />;
  if (query.isError || !data) return <ErrorState title={t("customer360.notFound")} description={query.error?.message} />;

  return (
    <PageLayout
      title={c?.name ?? t("customer360.title")}
      headerActions={
        <Button size="sm" variant="ghost" onClick={() => navigate(-1)}>
          <ArrowLeft />
          {t("back")}
        </Button>
      }
    >
      <div className="space-y-6">
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard label={t("customer360.orderValue")} value={<Money value={data.orderValue12m} align="start" />} icon={Coins} />
          <StatCard label={t("customer360.openQuotations")} value={String(data.openQuotations)} icon={FileText} />
          <StatCard label={t("customer360.winRate")} value={`${data.winRate}%`} icon={Trophy} />
        </div>
        {c ? (
          <Section id="profile" title={t("customer360.profile")}>
            <FieldGroup
              columns={3}
              fields={[
                { id: "code", label: t("columns.number"), value: c.code },
                { id: "contact", label: t("editor.contact"), value: [c.contactName, c.phone].filter(Boolean).join(" · ") || "—" },
                { id: "email", label: "Email", value: c.email ?? "—" },
                { id: "address", label: t("delivery.shipTo"), value: [c.address, c.city].filter(Boolean).join(", ") || "—", wide: true },
                { id: "term", label: t("terms.paymentDays"), value: t("daysValue", { count: c.paymentTermDays }) },
                { id: "limit", label: t("customer360.creditLimit"), value: <Money value={c.creditLimit} inline /> },
              ]}
            />
          </Section>
        ) : null}
        <div className="grid gap-6 lg:grid-cols-2">
          <DocList title={t("title")} rows={data.quotations.map((r) => ({ id: r.id, to: `/sales/quotations/${r.id}`, number: r.number, date: r.date, status: <Status status={q.status(r.status)} />, total: r.total }))} empty={t("empty.title")} />
          <DocList title={t("order.title")} rows={data.orders.map((r) => ({ id: r.id, to: `/sales/orders/${r.id}`, number: r.number, date: r.date, status: <Status status={o.order(r.status)} />, total: r.total }))} empty={t("order.empty")} />
          <DocList title={t("delivery.title")} rows={data.deliveries.map((r) => ({ id: r.id, to: `/sales/deliveries/${r.id}`, number: r.number, date: r.date, status: <Status status={o.delivery(r.status)} /> }))} empty={t("delivery.empty")} />
          <DocList title={t("return.title")} rows={data.returns.map((r) => ({ id: r.id, to: `/sales/returns?open=${r.id}`, number: r.number, date: r.date, status: <Status status={o.ret(r.status)} /> }))} empty={t("return.empty")} />
        </div>
      </div>
    </PageLayout>
  );
}

function DocList({ title, rows, empty }: { title: string; rows: { id: string; to: string; number: string; date: string; status: ReactNode; total?: string }[]; empty: string }) {
  return (
    <Section id={title} title={`${title} (${rows.length})`} flush>
      {rows.length === 0 ? (
        <p className="px-5 py-4 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y divide-border text-sm">
          {rows.slice(0, 10).map((r) => (
            <li key={r.id}>
              <Link to={r.to} className="flex items-center justify-between gap-3 px-5 py-2.5 hover:bg-interactive-hover">
                <span className="flex flex-col">
                  <span className="font-medium">{r.number}</span>
                  <DateValue value={r.date} size="xs" tone="muted" />
                </span>
                <span className="flex items-center gap-3">
                  {r.total ? <Money value={r.total} /> : null}
                  {r.status}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
