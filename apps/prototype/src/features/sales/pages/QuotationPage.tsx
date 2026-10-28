/**
 * @floorplan P-04 — One record, in full, with everything that hangs off it.
 * @reference /design/floorplans/object-page
 *
 * Satu quotation: editor (baru, Draft, atau revisi) dan dokumen baca dengan aksi sesuai status.
 * Angka dihitung langsung dengan `computeQuotation` yang sama dengan server.
 */
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Check, Copy, PaperPlaneTilt, PencilSimple, Plus, Printer, Trash, Trophy, X, XCircle, ArrowCounterClockwise } from "@phosphor-icons/react";
import {
  ActivityTrail, Badge, Button, Code, FieldGroup, Input, LineItemsGrid, Money, PageLayout, RevisionCompare, SearchableSelect, Section, Status, Switch, Textarea, TotalsPanel, WorkflowStepper,
  type LineColumn, type TotalRow, type WorkflowStage,
} from "@ozwals/ui";
import { ConfirmDialog, ErrorState, LoadingState, MessageStrip } from "@ozwals/platform-ui";
import { ApiError } from "@ozwals/api-client";
import { compareDecimal, computeQuotation, useFormatters } from "@ozwals/utils";
import { toast } from "sonner";
import { useSellableStock } from "@/features/inventory/inventory.api";
import { useWarehouseRefs } from "@/features/inventory/lib";
import { PrintPreview } from "@/features/settings/components/DocumentPrint";
import { useSettings } from "@/features/settings/settings.api";
import { useDeleteQuotation, useQuotation, useQuotationAction, useSaveQuotation, type LineType, type Quotation, type QuotationBody, type QuotationKind, type QuotationLine, type Terms } from "../sales.api";
import { useCustomers, useSalesLabels, useSalesRole } from "../lib";
import { AddLineDialog, type PickedLine } from "../components/AddLineDialog";
import { HppReference } from "../components/HppReference";
import { LoseDialog, NoteDialog, WinDialog } from "../components/QuotationDialogs";
import { QuotationPrint } from "../components/QuotationPrint";

type EditLine = { key: string; type: LineType; refId?: string; name: string; uom: string; qty: string; unitPrice: string; costPerUnit?: string };
type Draft = { customerId: string; date: string; discountPct: string; ppn: boolean; terms: Terms; notes: string; lines: EditLine[] };

const ORDER: Record<LineType, number> = { part: 0, item: 0, service: 1, custom: 2 };
const byGroup = (lines: EditLine[]) => [...lines].sort((a, b) => ORDER[a.type] - ORDER[b.type]);
let keySeq = 0;
const newKey = () => `k${++keySeq}`;
const isQty = (v: string) => /^\d+(\.\d+)?$/.test(v) && Number(v) > 0;
const isPrice = (v: string) => /^\d+(\.\d+)?$/.test(v);

function draftOf(q: Quotation): Draft {
  return {
    customerId: q.customerId,
    date: q.date,
    discountPct: q.discountPct,
    ppn: q.ppn,
    terms: q.terms,
    notes: q.notes ?? "",
    lines: q.lines.map((l) => ({ key: newKey(), type: l.type, refId: l.refId, name: l.name, uom: l.uom, qty: l.qty, unitPrice: l.unitPrice, costPerUnit: l.costPerUnit })),
  };
}

function emptyDraft(kind: QuotationKind): Draft {
  const terms: Terms = kind === "customer" ? { paymentDays: 30, validityDays: 30, indent: "2–4 minggu", workDuration: "7 hari kerja" } : { paymentDays: 30, validityDays: 30, minOrder: "", deliveryTime: "" };
  return { customerId: "", date: new Date().toISOString().slice(0, 10), discountPct: "0", ppn: true, terms, notes: "", lines: [] };
}

export function QuotationPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const isNew = !id || id === "new";
  const { t } = useTranslation("sales");
  const navigate = useNavigate();
  const role = useSalesRole();
  const labels = useSalesLabels();
  const customers = useCustomers();
  const refs = useWarehouseRefs();
  const stock = useSellableStock().data;
  const limits = useSettings("sales").data;
  const { formatDate, formatTime } = useFormatters();
  const query = useQuotation(isNew ? undefined : id);
  const save = useSaveQuotation();
  const action = useQuotationAction();
  const remove = useDeleteQuotation();
  const q = query.data;
  const kind: QuotationKind = isNew ? (params.get("kind") === "engineering" ? "engineering" : "customer") : (q?.kind ?? "customer");

  const [draft, setDraft] = useState<Draft>(() => emptyDraft(kind));
  const [revising, setRevising] = useState(false);
  const [adding, setAdding] = useState<"part" | "service" | null>(null);
  const [dialog, setDialog] = useState<"win" | "lose" | "reject" | "delete" | null>(null);
  const [printing, setPrinting] = useState(false);
  const [compareTo, setCompareTo] = useState<number | null>(null);

  useEffect(() => {
    if (q) setDraft(draftOf(q));
    setRevising(false);
  }, [q]);

  const owner = isNew || !q || q.salesId === role.me?.id || role.canApprove;
  const editing = role.canWrite && owner && (isNew || q?.status === "draft" || revising);
  const errors = save.error instanceof ApiError ? (save.error.fieldErrors ?? {}) : {};
  const calc = useMemo(() => computeQuotation(draft.lines, draft.discountPct || "0", draft.ppn), [draft.lines, draft.discountPct, draft.ppn]);
  const amountOf = useMemo(() => new Map(draft.lines.map((l, i) => [l.key, calc.amounts[i]!])), [draft.lines, calc.amounts]);

  const readyText = (partId: string | undefined, qty: string) => {
    if (!partId) return { text: "", ready: false };
    const byBranch = stock?.get(partId);
    const need = Number(qty) || 0;
    const ready = refs.branches.filter((b) => (byBranch?.get(b.id) ?? 0) >= need && need > 0).map((b) => b.code);
    return ready.length ? { text: t("ready", { branches: ready.join(" / ") }), ready: true } : { text: t("indent"), ready: false };
  };

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const setTerms = (patch: Partial<Terms>) => setDraft((d) => ({ ...d, terms: { ...d.terms, ...patch } }));
  const setLine = (key: string, patch: Partial<EditLine>) => setDraft((d) => ({ ...d, lines: d.lines.map((l) => (l.key === key ? { ...l, ...patch } : l)) }));
  const addLine = (line: PickedLine | EditLine) => setDraft((d) => ({ ...d, lines: byGroup([...d.lines, { key: newKey(), ...line }]) }));

  const body = (): QuotationBody => ({
    kind,
    customerId: draft.customerId,
    date: draft.date,
    discountPct: draft.discountPct || "0",
    ppn: draft.ppn,
    terms: draft.terms,
    notes: draft.notes || undefined,
    lines: byGroup(draft.lines).map(({ type, refId, name, uom, qty, unitPrice, costPerUnit }) => ({ type, refId, name, uom, qty, unitPrice, costPerUnit })),
  });

  const persist = (then?: (saved: Quotation) => void) =>
    save.mutate(
      { id: isNew ? undefined : q?.id, body: body() },
      {
        onSuccess: (saved) => {
          if (isNew) navigate(`/sales/quotations/${saved.id}`, { replace: true });
          if (then) then(saved);
          else toast.success(t("toast.saved", { number: saved.displayNumber }));
        },
      },
    );

  const run = (target: Quotation, kindOf: Parameters<typeof action.mutate>[0]["action"], payload?: object, after?: (r: Quotation) => void) =>
    action.mutate(
      { id: target.id, action: kindOf, payload },
      {
        onSuccess: (r) => {
          setDialog(null);
          toast.success(t(`toast.${kindOf}`, { number: r.displayNumber }));
          after?.(r);
        },
      },
    );

  const sendToCustomer = (target: Quotation) =>
    run(target, "send", undefined, (r) => {
      setPrinting(true);
      const c = customers.byId.get(r.customerId);
      if (c?.email) {
        const subject = t("mail.subject", { number: r.displayNumber });
        const text = t("mail.body", { name: c.contactName ?? c.name, number: r.displayNumber, sales: r.salesName });
        const a = document.createElement("a");
        a.href = `mailto:${c.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
        a.click();
      } else toast.warning(t("mail.noEmail"));
    });

  const finalizeAfterSave = () => persist((saved) => run(saved, "finalize"));

  if (!isNew && query.isPending) return <LoadingState variant="page" />;
  if (!isNew && (query.isError || !q)) return <ErrorState title={t("notFound")} description={query.error?.message} />;

  const status = q?.status ?? "draft";
  const customer = customers.byId.get(draft.customerId);
  const maxOwn = limits ? (role.isSuperadmin ? null : role.canApprove ? limits.maxDiscountManagerPct : limits.maxDiscountSalesPct) : null;
  const overOwn = maxOwn !== null && /^\d+(\.\d+)?$/.test(draft.discountPct) && compareDecimal(draft.discountPct, maxOwn) === 1;

  // ── Kolom baris ────────────────────────────────────────────────────────────
  const columns: LineColumn<EditLine>[] = [
    {
      id: "name",
      header: t("editor.item"),
      kind: "custom",
      value: (r) => r.name,
      render: (r) =>
        editing && r.type === "custom" ? (
          <Input aria-label={t("editor.customName")} value={r.name} placeholder={t("editor.customName")} onChange={(e) => setLine(r.key, { name: e.target.value })} />
        ) : (
          <div className="flex flex-col">
            <span className="font-medium">{r.name}</span>
            <span className="text-xs text-muted-foreground">{t(`lineType.${r.type}`)}</span>
          </div>
        ),
    },
    {
      id: "qty",
      header: t("editor.qty"),
      kind: "qty",
      value: (r) => r.qty,
      uom: (r) => r.uom,
      edit: { set: (r, raw) => ({ ...r, qty: raw.replace(",", ".") }), error: (r) => (isQty(r.qty) ? undefined : t("errors.qty")), inputMode: "decimal" },
    },
    {
      id: "price",
      header: t("editor.unitPrice"),
      kind: "custom",
      value: (r) => r.unitPrice,
      render: (r) => {
        const editable = editing && (r.type === "custom" || r.type === "item");
        return (
          <div className="flex flex-col items-end gap-0.5">
            {editable ? (
              <Input aria-label={t("editor.unitPrice")} inputMode="decimal" value={r.unitPrice} onChange={(e) => setLine(r.key, { unitPrice: e.target.value.replace(/[^\d.]/g, "") })} className={`text-right ${isPrice(r.unitPrice) ? "" : "border-danger"}`} />
            ) : (
              <Money value={r.unitPrice} />
            )}
            {r.type === "item" && r.costPerUnit ? <span className="text-xs text-muted-foreground">{t("editor.hppRef", { value: Number(r.costPerUnit).toLocaleString("id-ID") })}</span> : null}
          </div>
        );
      },
    },
    { id: "amount", header: t("editor.amount"), kind: "money", value: (r) => amountOf.get(r.key) ?? "0", total: calc.totals.subtotal },
    ...(kind === "customer"
      ? [
          {
            id: "remark",
            header: t("editor.remark"),
            kind: "custom" as const,
            value: () => "",
            render: (r: EditLine) => {
              if (r.type !== "part") return null;
              const rt = readyText(r.refId, r.qty);
              return <Badge variant={rt.ready ? "success" : "warning"}>{rt.text}</Badge>;
            },
          },
        ]
      : []),
  ];

  const totalRows: TotalRow[] = [
    ...(kind === "customer"
      ? [
          { id: "parts", label: t("totals.parts"), value: calc.totals.subtotalParts },
          { id: "services", label: t("totals.services"), value: calc.totals.subtotalServices },
          ...(Number(calc.totals.subtotalCustom) ? [{ id: "custom", label: t("totals.custom"), value: calc.totals.subtotalCustom }] : []),
        ]
      : []),
    { id: "subtotal", label: t("totals.subtotal"), value: calc.totals.subtotal, divider: kind === "customer" },
    ...(Number(draft.discountPct) > 0 ? [{ id: "discount", label: t("totals.discount", { pct: Number(draft.discountPct) }), value: calc.totals.discount, negative: true }, { id: "dpp", label: t("totals.dpp"), value: calc.totals.dpp }] : []),
    ...(draft.ppn ? [{ id: "ppn", label: t("totals.ppn"), value: calc.totals.ppnAmount }] : []),
    { id: "total", label: t("totals.total"), value: calc.totals.total, emphasis: true, divider: true },
  ];

  // ── Status di rail ─────────────────────────────────────────────────────────
  const stageState = (index: number, current: number): WorkflowStage["state"] => (index < current ? "done" : index === current ? "current" : "pending");
  const flow = ["draft", "created", "negotiation", status === "lost" ? "lost" : "won"] as const;
  const at = { draft: 0, waiting_approval: 0, created: 1, negotiation: 2, won: 3, lost: 3 }[status];
  const stages: WorkflowStage[] = flow.map((s, i) => ({ id: s, label: t(`status.${s}`), state: status === "lost" && i === 3 ? "blocked" : stageState(i, at) }));

  const title = isNew ? t(kind === "customer" ? "editor.newCustomer" : "editor.newEngineering") : q!.displayNumber;
  const fe = (field: string) => errors[field]?.[0];

  return (
    <PageLayout
      title={title}
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          {q ? <Status status={labels.status(status)} /> : null}
          {q?.expired ? <Badge variant="warning">{t("expired")}</Badge> : null}
          <Button size="sm" variant="ghost" onClick={() => navigate("/sales/quotations")}>
            <ArrowLeft />
            {t("back")}
          </Button>
          {q && !editing ? (
            <Button size="sm" variant="outline" onClick={() => setPrinting(true)}>
              <Printer />
              {t("actions.print")}
            </Button>
          ) : null}
          {q && role.canWrite ? (
            <Button size="sm" variant="ghost" onClick={() => run(q, "duplicate", undefined, (r) => navigate(`/sales/quotations/${r.id}`))}>
              <Copy />
              {t("actions.duplicate")}
            </Button>
          ) : null}
        </div>
      }
      banner={
        <>
          {save.error && !(save.error instanceof ApiError && save.error.fieldErrors) ? <MessageStrip tone="danger">{save.error.message}</MessageStrip> : null}
          {save.error instanceof ApiError && save.error.fieldErrors ? <MessageStrip tone="danger">{t("errors.check")}</MessageStrip> : null}
          {action.error ? <MessageStrip tone="danger">{action.error.message}</MessageStrip> : null}
          {editing && overOwn ? <MessageStrip tone="warning">{t("editor.overLimit", { max: Number(maxOwn) })}</MessageStrip> : null}
          {status === "waiting_approval" ? <MessageStrip tone="warning">{t("banner.waiting", { by: q?.approval?.requestedBy ?? "", pct: Number(q?.discountPct ?? 0) })}</MessageStrip> : null}
          {status === "draft" && q?.approval?.approved === false ? <MessageStrip tone="danger">{t("banner.rejected", { by: q.approval.decidedBy ?? "", note: q.approval.note ?? "" })}</MessageStrip> : null}
          {revising ? <MessageStrip tone="info">{t("banner.revising", { next: `R${(q?.revision ?? 0) + 1}` })}</MessageStrip> : null}
          {status === "won" && q?.po ? (
            <MessageStrip tone="success">
              {t("banner.won", { po: q.po.number, date: formatDate(q.po.date), file: q.po.fileName })}{" "}
              {q.order ? <Link className="font-medium underline" to={`/sales/orders/${q.order.id}`}>{t("banner.openSo", { number: q.order.number })}</Link> : null}
            </MessageStrip>
          ) : null}
          {status === "lost" && q?.lost ? <MessageStrip tone="info">{t("banner.lost", { reason: t(`lostReason.${q.lost.reason}`), note: q.lost.note ?? "" })}</MessageStrip> : null}
        </>
      }
      footerActions={
        <div className="flex flex-wrap justify-end gap-2">
          {editing ? (
            <>
              {revising ? (
                <Button size="sm" variant="ghost" onClick={() => (q ? (setDraft(draftOf(q)), setRevising(false)) : undefined)}>
                  <X />
                  {t("actions.cancelEdit")}
                </Button>
              ) : null}
              {q && status === "draft" && q.revision === 0 && !q.sentAt ? (
                <Button size="sm" variant="ghost" onClick={() => setDialog("delete")}>
                  <Trash />
                  {t("actions.delete")}
                </Button>
              ) : null}
              <Button size="sm" variant="outline" onClick={() => persist()} disabled={save.isPending || action.isPending}>
                {t("actions.saveDraft")}
              </Button>
              <Button size="sm" onClick={finalizeAfterSave} disabled={save.isPending || action.isPending || !draft.lines.length}>
                <Check />
                {overOwn ? t("actions.requestApproval") : t("actions.finalize")}
              </Button>
            </>
          ) : q ? (
            <>
              {status === "waiting_approval" && role.canApprove ? (
                <>
                  <Button size="sm" variant="outline" onClick={() => setDialog("reject")}>
                    <XCircle />
                    {t("actions.reject")}
                  </Button>
                  <Button size="sm" onClick={() => run(q, "approve")} disabled={action.isPending}>
                    <Check />
                    {t("actions.approve")}
                  </Button>
                </>
              ) : null}
              {role.canWrite && owner && (status === "created" || status === "negotiation" || status === "waiting_approval") ? (
                <>
                  {status !== "waiting_approval" ? (
                    <Button size="sm" variant="ghost" onClick={() => setDialog("lose")}>
                      {t("actions.lose")}
                    </Button>
                  ) : null}
                  <Button size="sm" variant="outline" onClick={() => setRevising(true)}>
                    <PencilSimple />
                    {status === "waiting_approval" ? t("actions.edit") : t("actions.revise")}
                  </Button>
                </>
              ) : null}
              {role.canWrite && owner && (status === "created" || status === "negotiation") ? (
                <>
                  <Button size="sm" variant="outline" onClick={() => setDialog("win")}>
                    <Trophy />
                    {t("actions.win")}
                  </Button>
                  <Button size="sm" onClick={() => sendToCustomer(q)} disabled={action.isPending}>
                    <PaperPlaneTilt />
                    {status === "negotiation" ? t("actions.resend") : t("actions.send")}
                  </Button>
                </>
              ) : null}
              {role.isSuperadmin && (status === "won" || status === "lost") ? (
                <Button size="sm" variant="outline" onClick={() => run(q, "reopen")}>
                  <ArrowCounterClockwise />
                  {t("actions.reopen")}
                </Button>
              ) : null}
            </>
          ) : null}
        </div>
      }
      aside={
        q ? (
          <div className="space-y-6">
            <Section id="flow" title={t("aside.status")} variant="plain">
              <WorkflowStepper stages={stages} orientation="vertical" />
            </Section>
            {q.revisions.length ? (
              <Section id="revisions" title={t("aside.revisions")} variant="plain">
                <div className="flex flex-wrap gap-2">
                  {q.revisions.map((r) => (
                    <Button key={r.revision} size="sm" variant={compareTo === r.revision ? "secondary" : "outline"} onClick={() => setCompareTo(compareTo === r.revision ? null : r.revision)}>
                      {r.revision ? `R${r.revision}` : t("aside.original")}
                    </Button>
                  ))}
                </div>
              </Section>
            ) : null}
            <Section id="activity" title={t("aside.activity")} variant="plain">
              <ActivityTrail
                emptyLabel={t("aside.noActivity")}
                entries={[...q.activity].reverse().map((a, i) => ({ id: String(i), day: formatDate(a.at), time: formatTime(a.at), actor: a.userName, summary: t(`activity.${a.action}`, { defaultValue: a.action }) + (a.note ? ` — ${a.note}` : "") }))}
              />
            </Section>
          </div>
        ) : undefined
      }
    >
      <div className="space-y-6">
        {compareTo !== null && q ? <RevisionPanel q={q} revision={compareTo} /> : null}

        <Section id="header" title={t("editor.to")}>
          {editing ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <span className="mb-2 block text-sm font-medium">{t("editor.customer")}</span>
                <SearchableSelect
                  value={draft.customerId}
                  onChange={(v) => {
                    const c = customers.byId.get(v);
                    set({ customerId: v });
                    if (c) setTerms({ paymentDays: c.paymentTermDays });
                  }}
                  options={customers.list.filter((c) => c.status === "aktif").map((c) => ({ value: c.id, label: `${c.code} — ${c.name}`, searchText: `${c.code} ${c.name} ${c.city ?? ""}` }))}
                  placeholder={t("editor.pickCustomer")}
                  searchPlaceholder={t("editor.search")}
                  emptyMessage={t("editor.noResult")}
                />
                {fe("customerId") ? <span className="mt-1 block text-xs text-danger">{fe("customerId")}</span> : null}
              </div>
              <label className="block text-sm">
                <span className="mb-2 block font-medium">{t("editor.date")}</span>
                <Input type="date" value={draft.date} onChange={(e) => set({ date: e.target.value })} />
              </label>
              {customer ? (
                <p className="text-sm text-muted-foreground sm:col-span-2">
                  {[customer.contactName, customer.email, customer.phone, customer.city].filter(Boolean).join(" · ")}
                  {!customer.email ? <span className="ml-2 text-warning-on-tint">{t("mail.noEmail")}</span> : null}
                </p>
              ) : null}
            </div>
          ) : (
            <FieldGroup
              columns={3}
              fields={[
                { id: "customer", label: t("editor.customer"), value: customer ? <Link className="text-primary hover:underline" to={`/sales/customers/${customer.id}`}>{customer.name}</Link> : "—" },
                { id: "contact", label: t("editor.contact"), value: [customer?.contactName, customer?.email].filter(Boolean).join(" · ") || "—" },
                { id: "sales", label: t("columns.sales"), value: q?.salesName ?? "—" },
                { id: "date", label: t("editor.date"), value: formatDate(draft.date) },
                { id: "valid", label: t("columns.validUntil"), value: q ? formatDate(q.validUntil) : "—" },
                { id: "number", label: t("columns.number"), value: q ? <Code value={q.displayNumber} /> : "—" },
              ]}
            />
          )}
        </Section>

        {q?.estimate ? <HppReference estimate={q.estimate} requestNumber={q.priceRequestNumber} /> : null}

        <Section
          id="lines"
          title={t("editor.lines")}
          flush
          actions={
            editing ? (
              <div className="flex flex-wrap gap-2">
                {kind === "customer" ? (
                  <>
                    <Button size="sm" variant="outline" onClick={() => setAdding("part")}>
                      <Plus />
                      {t("editor.addPart")}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setAdding("service")}>
                      <Plus />
                      {t("editor.addService")}
                    </Button>
                  </>
                ) : null}
                <Button size="sm" variant="outline" onClick={() => addLine({ key: newKey(), type: "custom", name: "", uom: "PCS", qty: "1", unitPrice: "0" })}>
                  <Plus />
                  {t("editor.addCustom")}
                </Button>
              </div>
            ) : null
          }
        >
          <LineItemsGrid
            rows={draft.lines}
            columns={columns}
            rowKey={(r) => r.key}
            mode={editing ? "edit" : "read"}
            onRowsChange={editing ? (rows) => set({ lines: rows }) : undefined}
            duplicateRow={(r) => ({ ...r, key: newKey() })}
            totalLabel={t("totals.subtotal")}
            emptyLabel={editing ? t("editor.emptyEdit") : t("editor.empty")}
            totalsArePreview={editing}
            rowMessages={(r) => {
              const i = draft.lines.indexOf(r);
              const msg = fe(`lines.${i}.refId`) ?? fe(`lines.${i}.qty`) ?? fe(`lines.${i}.name`) ?? fe(`lines.${i}.unitPrice`);
              return msg ? [{ tone: "error", message: msg }] : undefined;
            }}
            labels={{ addRow: t("editor.addCustom"), duplicate: t("editor.duplicateLine"), moveDown: t("editor.moveDown"), moveUp: t("editor.moveUp"), preview: t("editor.preview"), remove: t("editor.removeLine"), rowActions: t("actions.menu") }}
          />
        </Section>

        <div className="grid gap-6 lg:grid-cols-2">
          <Section id="terms" title={t("terms.title")}>
            {editing ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {kind === "customer" ? (
                  <>
                    <TextInput label={t("terms.indent")} value={draft.terms.indent ?? ""} onChange={(v) => setTerms({ indent: v })} />
                    <TextInput label={t("terms.workDuration")} value={draft.terms.workDuration ?? ""} onChange={(v) => setTerms({ workDuration: v })} />
                  </>
                ) : (
                  <>
                    <TextInput label={t("terms.minOrder")} value={draft.terms.minOrder ?? ""} onChange={(v) => setTerms({ minOrder: v })} />
                    <TextInput label={t("terms.deliveryTime")} value={draft.terms.deliveryTime ?? ""} onChange={(v) => setTerms({ deliveryTime: v })} />
                  </>
                )}
                <TextInput label={t("terms.paymentDays")} value={String(draft.terms.paymentDays)} onChange={(v) => setTerms({ paymentDays: Number(v.replace(/\D/g, "")) || 0 })} suffix={t("days")} error={fe("terms.paymentDays")} />
                <TextInput label={t("terms.validityDays")} value={String(draft.terms.validityDays)} onChange={(v) => setTerms({ validityDays: Number(v.replace(/\D/g, "")) || 0 })} suffix={t("days")} error={fe("terms.validityDays")} />
                <label className="block text-sm sm:col-span-2">
                  <span className="mb-2 block font-medium">{t("terms.notes")}</span>
                  <Textarea value={draft.notes} onChange={(e) => set({ notes: e.target.value })} />
                </label>
              </div>
            ) : (
              <FieldGroup
                columns={2}
                fields={[
                  ...(kind === "customer"
                    ? [
                        { id: "indent", label: t("terms.indent"), value: draft.terms.indent || "—" },
                        { id: "work", label: t("terms.workDuration"), value: draft.terms.workDuration || "—" },
                      ]
                    : [
                        { id: "min", label: t("terms.minOrder"), value: draft.terms.minOrder || "—" },
                        { id: "delivery", label: t("terms.deliveryTime"), value: draft.terms.deliveryTime || "—" },
                      ]),
                  { id: "payment", label: t("terms.paymentDays"), value: draft.terms.paymentDays ? t("terms.paymentLine", { days: draft.terms.paymentDays }) : t("terms.cashLine") },
                  { id: "validity", label: t("terms.validityDays"), value: t("daysValue", { count: draft.terms.validityDays }) },
                  ...(draft.notes ? [{ id: "notes", label: t("terms.notes"), value: draft.notes, wide: true }] : []),
                ]}
              />
            )}
          </Section>

          <Section id="totals" title={t("totals.title")}>
            {editing ? (
              <div className="mb-4 flex flex-wrap items-end gap-6">
                <label className="block text-sm">
                  <span className="mb-2 block font-medium">{t("totals.discountInput")}</span>
                  <span className="relative block w-32">
                    <Input inputMode="decimal" value={draft.discountPct} onChange={(e) => set({ discountPct: e.target.value.replace(",", ".").replace(/[^\d.]/g, "") })} className={`pr-8 text-right ${fe("discountPct") ? "border-danger" : ""}`} />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
                  </span>
                  {fe("discountPct") ? <span className="mt-1 block text-xs text-danger">{fe("discountPct")}</span> : null}
                  {maxOwn !== null ? <span className="mt-1 block text-xs text-muted-foreground">{t("editor.limitHint", { max: Number(maxOwn) })}</span> : null}
                </label>
                <label className="flex items-center gap-2 pb-2 text-sm">
                  <Switch aria-label={t("totals.ppnToggle")} checked={draft.ppn} onCheckedChange={(v) => set({ ppn: v })} />
                  {t("totals.ppnToggle")}
                </label>
              </div>
            ) : null}
            <TotalsPanel rows={totalRows} currency="IDR" width="fill" previewLabel={editing ? t("editor.preview") : undefined} />
          </Section>
        </div>
      </div>

      <AddLineDialog mode={adding} onClose={() => setAdding(null)} onAdd={(line) => addLine(line)} />
      {q ? (
        <>
          <WinDialog open={dialog === "win"} onClose={() => setDialog(null)} pending={action.isPending} error={action.error} onSubmit={(po) => run(q, "win", po, (r) => r.order && navigate(`/sales/orders/${r.order.id}`))} />
          <LoseDialog open={dialog === "lose"} onClose={() => setDialog(null)} pending={action.isPending} error={action.error} onSubmit={(v) => run(q, "lose", v)} />
          <NoteDialog open={dialog === "reject"} title={t("reject.title")} label={t("reject.note")} submitLabel={t("actions.reject")} required onClose={() => setDialog(null)} pending={action.isPending} error={action.error} onSubmit={(note) => run(q, "reject", { note })} />
          <ConfirmDialog
            open={dialog === "delete"}
            onOpenChange={(o) => !o && setDialog(null)}
            title={t("delete.title")}
            description={t("delete.description", { number: q.displayNumber })}
            confirmLabel={t("actions.delete")}
            tone="danger"
            isPending={remove.isPending}
            onConfirm={() => remove.mutate(q.id, { onSuccess: () => { toast.success(t("toast.deleted")); navigate("/sales/quotations"); } })}
          />
          <PrintPreview open={printing} onClose={() => setPrinting(false)} documentNumber={q.displayNumber}>
            <QuotationPrint q={q} customer={customer} readyText={(l: QuotationLine) => readyText(l.refId, l.qty).text} />
          </PrintPreview>
        </>
      ) : null}
    </PageLayout>
  );
}

function TextInput({ label, value, onChange, suffix, error }: { label: string; value: string; onChange: (v: string) => void; suffix?: string; error?: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-2 block font-medium">{label}</span>
      <span className="relative block">
        <Input value={value} onChange={(e) => onChange(e.target.value)} className={`${suffix ? "pr-14" : ""} ${error ? "border-danger" : ""}`} />
        {suffix ? <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{suffix}</span> : null}
      </span>
      {error ? <span className="mt-1 block text-xs text-danger">{error}</span> : null}
    </label>
  );
}

/** Bandingkan revisi lama dengan isi sekarang: baris & angka yang berubah. */
function RevisionPanel({ q, revision }: { q: Quotation; revision: number }) {
  const { t } = useTranslation("sales");
  const old = q.revisions.find((r) => r.revision === revision);
  if (!old) return null;
  const key = (l: QuotationLine) => `${l.type}:${l.refId ?? l.name}`;
  const before = new Map(old.lines.map((l) => [key(l), l]));
  const after = new Map(q.lines.map((l) => [key(l), l]));
  const changes: { id: string; label: string; kind: "changed" | "added" | "removed"; before?: React.ReactNode; after?: React.ReactNode }[] = [];
  let unchanged = 0;
  for (const [k, l] of after) {
    const b = before.get(k);
    if (!b) changes.push({ id: k, label: l.name, kind: "added", after: `${Number(l.qty)} ${l.uom}` });
    else if (b.qty !== l.qty || b.unitPrice !== l.unitPrice) changes.push({ id: k, label: l.name, kind: "changed", before: `${Number(b.qty)} × ${Number(b.unitPrice).toLocaleString()}`, after: `${Number(l.qty)} × ${Number(l.unitPrice).toLocaleString()}` });
    else unchanged += 1;
  }
  for (const [k, l] of before) if (!after.has(k)) changes.push({ id: k, label: l.name, kind: "removed", before: `${Number(l.qty)} ${l.uom}` });
  if (old.discountPct !== q.discountPct) changes.push({ id: "discount", label: t("totals.discountInput"), kind: "changed", before: `${Number(old.discountPct)}%`, after: `${Number(q.discountPct)}%` });
  if (old.totals.total !== q.totals.total) changes.push({ id: "total", label: t("totals.total"), kind: "changed", before: <Money value={old.totals.total} inline />, after: <Money value={q.totals.total} inline /> });
  return (
    <Section id="compare" title={t("aside.compareTitle", { from: revision ? `R${revision}` : t("aside.original"), to: q.revision ? `R${q.revision}` : t("aside.original") })}>
      <RevisionCompare
        fromLabel={revision ? `R${revision}` : t("aside.original")}
        toLabel={q.revision ? `R${q.revision}` : t("aside.current")}
        changes={changes}
        unchanged={unchanged}
        labels={{ added: t("compare.added"), changed: t("compare.changed"), removed: t("compare.removed"), identical: t("compare.identical"), identicalHint: t("compare.identicalHint"), summary: t("compare.summary") }}
      />
    </Section>
  );
}
