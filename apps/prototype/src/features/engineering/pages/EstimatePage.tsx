/**
 * @floorplan P-04 — One record, in full, with everything that hangs off it.
 * @reference /design/floorplans/object-page
 *
 * Satu estimasi: editor HPP (material/labor/consumable + indirect %, analisa gambar) → Submit →
 * approval Engineering Manager. Engineering hanya menentukan HPP; harga jual oleh Sales (004).
 */
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Check, FileText, MagnifyingGlass, Paperclip, Plus, Trash, X } from "@phosphor-icons/react";
import { Button, FieldGroup, Input, Money, PageLayout, Qty, SearchableSelect, Section, Status, TotalsPanel, type TotalRow, type WorkflowStage, WorkflowStepper } from "@ozwals/ui";
import { ErrorState, LoadingState, MessageStrip } from "@ozwals/platform-ui";
import { ApiError } from "@ozwals/api-client";
import { INDIRECT_KEYS, computeEstimate, useFormatters, type EstimateConsumable, type EstimateIndirect, type EstimateLabor, type EstimateMaterial } from "@ozwals/utils";
import { toast } from "sonner";
import { partQueries, referenceQueries } from "@/features/master/master.api";
import { useSettings } from "@/features/settings/settings.api";
import { useCustomers } from "@/features/sales/lib";
import { useEstimate, useEstimateAction, useSaveEstimate, useSubmitEstimate, type EstimateBody } from "../engineering.api";
import { useEngineeringRole, useEstimateLabels } from "../lib";
import { AnalyzeDialog } from "../components/AnalyzeDialog";
import { NoteDialog } from "@/features/sales/components/QuotationDialogs";

let rid = 0;
const rowId = (p: string) => `${p}-${++rid}`;
const isNum = (v: string) => /^\d+(\.\d+)?$/.test(v);

type Draft = { material: EstimateMaterial[]; labor: EstimateLabor[]; consumable: EstimateConsumable[]; indirect: EstimateIndirect; drawings: { name: string; size: number; type: string }[]; note: string };

export function EstimatePage() {
  const { id } = useParams();
  const { t } = useTranslation("engineering");
  const navigate = useNavigate();
  const role = useEngineeringRole();
  const labels = useEstimateLabels();
  const customers = useCustomers();
  const { formatDate, formatTime } = useFormatters();
  const parts = partQueries.useLookup().data?.rows;
  const uoms = referenceQueries.uom.useLookup().data?.rows;
  const engSettings = useSettings("engineering").data;
  const query = useEstimate(id);
  const save = useSaveEstimate();
  const submit = useSubmitEstimate();
  const action = useEstimateAction();
  const pr = query.data;

  const defaultIndirect = useMemo<EstimateIndirect>(
    () => engSettings ?? { overheadPct: "12", adminPct: "5", depreciationPct: "2", safetyPct: "2", maintenancePct: "3" },
    [engSettings],
  );
  const [draft, setDraft] = useState<Draft>({ material: [], labor: [], consumable: [], indirect: defaultIndirect, drawings: [], note: "" });
  const [analyzeFile, setAnalyzeFile] = useState<string | null>(null);
  const [confirmReject, setConfirmReject] = useState(false);

  useEffect(() => {
    if (!pr) return;
    const e = pr.estimate;
    setDraft({
      material: e?.material ?? [],
      labor: e?.labor ?? [],
      consumable: e?.consumable ?? [],
      indirect: e?.indirect ?? defaultIndirect,
      drawings: e?.drawings ?? pr.files.filter((f) => /\.(dwg|dxf|pdf|jpg|jpeg|png)$/i.test(f.name)),
      note: e?.note ?? "",
    });
  }, [pr, defaultIndirect]);

  const priceOf = (partId: string) => parts?.find((p) => p.id === partId)?.avgPrice ?? "0";
  const stockOf = (partId: string) => parts?.find((p) => p.id === partId);
  const uomOf = (partId: string) => uoms?.find((u) => u.id === parts?.find((p) => p.id === partId)?.uomId)?.code ?? "";
  // eslint-disable-next-line react-hooks/exhaustive-deps -- priceOf derives from parts
  const totals = useMemo(() => (pr ? computeEstimate(draft, pr.qty, priceOf) : null), [draft, pr, parts]);

  if (query.isPending) return <LoadingState variant="page" />;
  if (query.isError || !pr) return <ErrorState title={t("notFound")} description={query.error?.message} />;

  const editing = role.canWrite && (pr.status === "requested" || pr.status === "on_process");
  const partOptions = (parts ?? []).filter((p) => p.status === "aktif").map((p) => ({ value: p.id, label: `${p.code} — ${p.name}`, searchText: `${p.code} ${p.name}` }));

  const body = (): EstimateBody => ({ material: draft.material, labor: draft.labor, consumable: draft.consumable, indirect: draft.indirect, drawings: draft.drawings, note: draft.note || undefined });
  const addMaterials = (rows: { partId: string; qty: string }[]) => setDraft((d) => ({ ...d, material: [...d.material, ...rows.map((r) => ({ id: rowId("em"), partId: r.partId, qty: r.qty }))] }));

  const totalRows: TotalRow[] = totals
    ? [
        { id: "material", label: t("editor.materialTotal"), value: totals.materialTotal },
        { id: "labor", label: t("editor.laborTotal"), value: totals.laborTotal },
        { id: "consumable", label: t("editor.consumableTotal"), value: totals.consumableTotal },
        { id: "total1", label: t("editor.total1"), value: totals.total1, divider: true },
        ...INDIRECT_KEYS.map((k) => ({ id: k, label: `${t(`editor.${k}`)} ${Number(draft.indirect[k] || 0)}%`, value: totals.indirectAmounts[k] })),
        { id: "total2", label: t("editor.total2"), value: totals.total2, divider: true },
        { id: "hpp", label: t("editor.hpp"), value: totals.hpp, emphasis: true, divider: true },
        { id: "hppUnit", label: t("editor.hppPerUnit"), value: totals.hppPerUnit },
      ]
    : [];

  const stages: WorkflowStage[] = (["requested", "on_process", "waiting_approval", "estimated"] as const).map((st, i) => {
    const order = { requested: 0, on_process: 1, waiting_approval: 2, estimated: 3, quoted: 4 }[pr.status];
    return { id: st, label: t(`status.${st}`), state: i < order ? "done" : i === order ? "current" : "pending" };
  });

  return (
    <PageLayout
      title={pr.number}
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          <Status status={labels.status(pr.status)} />
          <Button size="sm" variant="ghost" onClick={() => navigate("/engineering/estimates")}>
            <ArrowLeft />
            {t("back")}
          </Button>
        </div>
      }
      banner={
        <>
          {save.error && !(save.error instanceof ApiError && save.error.fieldErrors) ? <MessageStrip tone="danger">{save.error.message}</MessageStrip> : null}
          {submit.error instanceof ApiError && submit.error.fieldErrors?.lines ? <MessageStrip tone="danger">{submit.error.fieldErrors.lines[0]}</MessageStrip> : null}
          {action.error ? <MessageStrip tone="danger">{action.error.message}</MessageStrip> : null}
          {pr.status === "waiting_approval" ? <MessageStrip tone="warning">{t("banner.waiting")}</MessageStrip> : null}
          {pr.status === "on_process" && pr.estimate?.note?.match(/ditolak|rejected/i) ? <MessageStrip tone="danger">{pr.estimate.note}</MessageStrip> : null}
          {pr.status === "estimated" ? <MessageStrip tone="success">{t("banner.estimated")}</MessageStrip> : null}
          {pr.status === "quoted" ? <MessageStrip tone="info">{t("banner.quoted")}</MessageStrip> : null}
        </>
      }
      footerActions={
        <div className="flex flex-wrap justify-end gap-2">
          {editing ? (
            <>
              <Button size="sm" variant="outline" onClick={() => save.mutate({ id: pr.id, body: body() }, { onSuccess: () => toast.success(t("toast.saved")) })} disabled={save.isPending}>
                {t("editor.save")}
              </Button>
              <Button size="sm" onClick={() => submit.mutate({ id: pr.id, body: body() }, { onSuccess: () => toast.success(t("toast.submitted")) })} disabled={submit.isPending}>
                <Check />
                {t("editor.submit")}
              </Button>
            </>
          ) : null}
          {role.canApprove && pr.status === "waiting_approval" ? (
            <>
              <Button size="sm" variant="outline" onClick={() => setConfirmReject(true)}>
                <X />
                {t("editor.reject")}
              </Button>
              <Button size="sm" onClick={() => action.mutate({ id: pr.id, action: "approve" }, { onSuccess: () => toast.success(t("toast.approved")) })} disabled={action.isPending}>
                <Check />
                {t("editor.approve")}
              </Button>
            </>
          ) : null}
        </div>
      }
      aside={
        <div className="space-y-6">
          <Section id="flow" title={t("aside.status")} variant="plain">
            <WorkflowStepper stages={stages} orientation="vertical" />
          </Section>
          {pr.quotationId ? (
            <Section id="q" title={t("aside.quotation")} variant="plain">
              <Link className="text-sm text-primary hover:underline" to={`/sales/quotations/${pr.quotationId}`}>
                {t("aside.openQuotation")}
              </Link>
            </Section>
          ) : null}
          {pr.estimate ? (
            <Section id="by" title={t("aside.estimatedBy")} variant="plain">
              <p className="text-sm">
                {pr.estimate.by} · {formatDate(pr.estimate.at)} {formatTime(pr.estimate.at)}
              </p>
            </Section>
          ) : null}
        </div>
      }
    >
      <div className="space-y-6">
        <Section id="req" title={t("request")}>
          <FieldGroup
            columns={3}
            fields={[
              { id: "customer", label: t("customer"), value: customers.nameOf(pr.customerId) },
              { id: "title", label: t("item"), value: pr.title, wide: true },
              { id: "qty", label: t("qty"), value: <Qty value={pr.qty} inline align="start" /> },
              { id: "sales", label: t("requestedBy"), value: pr.salesName },
              { id: "files", label: t("files"), value: pr.files.map((f) => f.name).join(", ") || "—", wide: true },
              ...(pr.note ? [{ id: "note", label: t("note"), value: pr.note, wide: true }] : []),
            ]}
          />
        </Section>

        <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
          <div className="space-y-6">
            <LineBlock
              title={t("editor.material")}
              editing={editing}
              onAdd={() => setDraft((d) => ({ ...d, material: [...d.material, { id: rowId("em"), partId: "", qty: "1" }] }))}
              addLabel={t("editor.addMaterial")}
              extraAction={editing ? <AnalyzeMenu files={draft.drawings} onPick={(f) => setAnalyzeFile(f)} label={t("editor.analyze")} /> : null}
              head={[t("editor.part"), t("editor.qty"), t("editor.price"), t("editor.amount"), ""]}
              rows={draft.material}
              empty={draft.drawings.length ? t("editor.noMaterialAnalyze") : t("editor.noMaterial")}
              emptyAction={
                editing && draft.drawings.length ? (
                  <Button className="mt-3" size="sm" onClick={() => setAnalyzeFile(draft.drawings[0]!.name)}>
                    <MagnifyingGlass />
                    {t("editor.analyzeStart")}
                  </Button>
                ) : null
              }
              render={(m) => {
                const short = m.partId && stockOf(m.partId);
                const belowQty = short && Number(short.minQty?.["br-jkt"] ?? 0) >= 0; // info saja
                void belowQty;
                return (
                  <>
                    <td className="py-1.5 pr-2">
                      {editing ? (
                        <SearchableSelect value={m.partId} onChange={(v) => setDraft((d) => ({ ...d, material: d.material.map((x) => (x.id === m.id ? { ...x, partId: v } : x)) }))} options={partOptions} placeholder={t("editor.pickPart")} searchPlaceholder={t("editor.search")} emptyMessage={t("editor.noResult")} />
                      ) : (
                        <span>{parts?.find((p) => p.id === m.partId)?.name ?? m.partId}</span>
                      )}
                    </td>
                    <td className="py-1.5 pr-2 text-right">
                      {editing ? (
                        <Input aria-label={t("editor.qty")} inputMode="decimal" value={m.qty} onChange={(e) => setDraft((d) => ({ ...d, material: d.material.map((x) => (x.id === m.id ? { ...x, qty: e.target.value.replace(",", ".") } : x)) }))} className={`ml-auto w-20 text-right ${isNum(m.qty) ? "" : "border-danger"}`} />
                      ) : (
                        <Qty value={m.qty} uom={uomOf(m.partId)} />
                      )}
                    </td>
                    <td className="py-1.5 pr-2 text-right">
                      <Money value={priceOf(m.partId)} />
                    </td>
                    <td className="py-1.5 pr-2 text-right">
                      <Money value={totals ? computeEstimate({ ...draft, material: [m] }, pr.qty, priceOf).materialTotal : "0"} />
                    </td>
                    <td className="py-1.5">{editing ? <RemoveBtn onClick={() => setDraft((d) => ({ ...d, material: d.material.filter((x) => x.id !== m.id) }))} label={t("editor.remove")} /> : null}</td>
                  </>
                );
              }}
            />

            <LineBlock
              title={t("editor.labor")}
              editing={editing}
              onAdd={() => setDraft((d) => ({ ...d, labor: [...d.labor, { id: rowId("el"), desc: "", people: "1", hours: "1", rate: "40000" }] }))}
              addLabel={t("editor.addLabor")}
              head={[t("editor.laborDesc"), t("editor.people"), t("editor.hours"), t("editor.rate"), t("editor.amount"), ""]}
              rows={draft.labor}
              empty={t("editor.noLabor")}
              render={(l) => (
                <>
                  <td className="py-1.5 pr-2">{editing ? <Input aria-label={t("editor.laborDesc")} value={l.desc} onChange={(e) => setDraft((d) => ({ ...d, labor: d.labor.map((x) => (x.id === l.id ? { ...x, desc: e.target.value } : x)) }))} /> : l.desc}</td>
                  {(["people", "hours", "rate"] as const).map((f) => (
                    <td key={f} className="py-1.5 pr-2 text-right">
                      {editing ? <Input aria-label={t(`editor.${f === "people" ? "people" : f === "hours" ? "hours" : "rate"}`)} inputMode="decimal" value={l[f]} onChange={(e) => setDraft((d) => ({ ...d, labor: d.labor.map((x) => (x.id === l.id ? { ...x, [f]: e.target.value.replace(",", ".") } : x)) }))} className="ml-auto w-16 text-right" /> : f === "rate" ? <Money value={l[f]} /> : l[f]}
                    </td>
                  ))}
                  <td className="py-1.5 pr-2 text-right">
                    <Money value={computeEstimate({ material: [], labor: [l], consumable: [], indirect: draft.indirect }, pr.qty, priceOf).laborTotal} />
                  </td>
                  <td className="py-1.5">{editing ? <RemoveBtn onClick={() => setDraft((d) => ({ ...d, labor: d.labor.filter((x) => x.id !== l.id) }))} label={t("editor.remove")} /> : null}</td>
                </>
              )}
            />

            <LineBlock
              title={t("editor.consumable")}
              editing={editing}
              onAdd={() => setDraft((d) => ({ ...d, consumable: [...d.consumable, { id: rowId("ec"), desc: "", amount: "0" }] }))}
              addLabel={t("editor.addConsumable")}
              head={[t("editor.consumableDesc"), t("editor.amount"), ""]}
              rows={draft.consumable}
              empty={t("editor.noConsumable")}
              render={(c) => (
                <>
                  <td className="py-1.5 pr-2">{editing ? <Input aria-label={t("editor.consumableDesc")} value={c.desc} onChange={(e) => setDraft((d) => ({ ...d, consumable: d.consumable.map((x) => (x.id === c.id ? { ...x, desc: e.target.value } : x)) }))} /> : c.desc}</td>
                  <td className="py-1.5 pr-2 text-right">{editing ? <Input aria-label={t("editor.amount")} inputMode="decimal" value={c.amount} onChange={(e) => setDraft((d) => ({ ...d, consumable: d.consumable.map((x) => (x.id === c.id ? { ...x, amount: e.target.value.replace(/[^\d.]/g, "") } : x)) }))} className="ml-auto w-32 text-right" /> : <Money value={c.amount} />}</td>
                  <td className="py-1.5">{editing ? <RemoveBtn onClick={() => setDraft((d) => ({ ...d, consumable: d.consumable.filter((x) => x.id !== c.id) }))} label={t("editor.remove")} /> : null}</td>
                </>
              )}
            />

            {editing ? (
              <Section id="indirect" title={t("editor.indirect")}>
                <div className="grid gap-3 sm:grid-cols-5">
                  {INDIRECT_KEYS.map((k) => (
                    <label key={k} className="block text-sm">
                      <span className="mb-1 block text-xs text-muted-foreground">{t(`editor.${k}`)}</span>
                      <span className="relative block">
                        <Input inputMode="decimal" value={draft.indirect[k]} onChange={(e) => setDraft((d) => ({ ...d, indirect: { ...d.indirect, [k]: e.target.value.replace(/[^\d.]/g, "") } }))} className="pr-7 text-right" />
                        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
                      </span>
                    </label>
                  ))}
                </div>
              </Section>
            ) : null}

            <Section id="drawings" title={t("editor.drawings")}>
              {editing ? (
                <label className="mb-3 flex cursor-pointer items-center gap-2 rounded-[var(--radius-input)] border border-dashed border-border px-3 py-2 text-sm text-muted-foreground hover:bg-interactive-hover">
                  <Paperclip />
                  {t("editor.addDrawing")}
                  <input type="file" accept=".jpg,.jpeg,.png,.dwg,.dxf,.pdf" multiple className="hidden" onChange={(e) => { const fs = [...(e.target.files ?? [])].map((f) => ({ name: f.name, size: f.size, type: f.type || "application/octet-stream" })); setDraft((d) => ({ ...d, drawings: [...d.drawings, ...fs] })); }} />
                </label>
              ) : null}
              {draft.drawings.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("editor.noDrawing")}</p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {draft.drawings.map((f, i) => (
                    <li key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-[var(--radius-input)] border border-border px-2 py-1">
                      <FileText className="text-muted-foreground" />
                      <span className="flex-1 truncate">{f.name}</span>
                      {editing ? (
                        <Button type="button" size="sm" variant="ghost" onClick={() => setAnalyzeFile(f.name)}>
                          <MagnifyingGlass />
                          {t("editor.analyze")}
                        </Button>
                      ) : null}
                      {editing ? <RemoveBtn onClick={() => setDraft((d) => ({ ...d, drawings: d.drawings.filter((_, j) => j !== i) }))} label={t("editor.remove")} /> : null}
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </div>

          <Section id="totals" title={t("editor.hppTitle")}>
            <TotalsPanel rows={totalRows} currency="IDR" width="fill" previewLabel={editing ? t("editor.preview") : undefined} />
            <p className="mt-3 text-xs text-muted-foreground">{t("editor.hppHint")}</p>
          </Section>
        </div>
      </div>

      <AnalyzeDialog estimateId={pr.id} fileName={analyzeFile} onClose={() => setAnalyzeFile(null)} onAdd={addMaterials} />
      <NoteDialog
        open={confirmReject}
        title={t("editor.reject")}
        label={t("editor.rejectNote")}
        submitLabel={t("editor.reject")}
        required
        onClose={() => setConfirmReject(false)}
        pending={action.isPending}
        error={action.error}
        onSubmit={(note) => action.mutate({ id: pr.id, action: "reject", payload: { note } }, { onSuccess: () => { setConfirmReject(false); toast.success(t("toast.rejected")); } })}
      />
    </PageLayout>
  );
}

function LineBlock<T extends { id: string }>({ title, editing, onAdd, addLabel, extraAction, head, rows, empty, emptyAction, render }: { title: string; editing: boolean; onAdd: () => void; addLabel: string; extraAction?: React.ReactNode; head: string[]; rows: T[]; empty: string; emptyAction?: React.ReactNode; render: (row: T) => React.ReactNode }) {
  return (
    <Section id={title} title={title} flush actions={editing ? <div className="flex gap-2">{extraAction}<Button size="sm" variant="outline" onClick={onAdd}><Plus />{addLabel}</Button></div> : undefined}>
      {rows.length === 0 ? (
        <div className="px-5 py-3"><p className="text-sm text-muted-foreground">{empty}</p>{emptyAction}</div>
      ) : (
        <div className="overflow-x-auto px-5 pb-2">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>{head.map((h, i) => <th key={i} className={`pb-2 pr-2 font-medium ${i > 0 && i < head.length - 1 ? "text-right" : ""}`}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-border align-top">
                  {render(r)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

function RemoveBtn({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <Button type="button" size="icon-xs" variant="ghost" aria-label={label} onClick={onClick}>
      <Trash />
    </Button>
  );
}

function AnalyzeMenu({ files, onPick, label }: { files: { name: string }[]; onPick: (name: string) => void; label: string }) {
  const first = files[0]?.name;
  if (!first) return null;
  return (
    <Button size="sm" variant="outline" onClick={() => onPick(first)}>
      <MagnifyingGlass />
      {label}
    </Button>
  );
}
