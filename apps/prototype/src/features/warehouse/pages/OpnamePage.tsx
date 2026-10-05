/**
 * @floorplan P-04 — One record, in full, with everything that hangs off it.
 * @reference /design/floorplans/object-page
 *
 * Satu stock opname: lembar hitung (Draft/Dihitung), selisih (Review), posting penyesuaian,
 * dan cetak lembar hitung kosong + berita acara hasil.
 */
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle, ClipboardText, FloppyDisk, Printer, X } from "@phosphor-icons/react";
import { Button, Code, FieldGroup, Input, Money, PageLayout, Qty, Section, Status, StatCard } from "@ozwals/ui";
import { ConfirmDialog, ErrorState, LoadingState, MessageStrip } from "@ozwals/platform-ui";
import { useHasPermission } from "@ozwals/auth";
import { multiplyDecimal, roundDecimal, subtractDecimal, sumDecimals, useFormatters } from "@ozwals/utils";
import { toast } from "sonner";
import { partQueries } from "@/features/master/master.api";
import { useInventoryLabels, useWarehouseRefs } from "@/features/inventory/lib";
import { PrintPreview } from "@/features/settings/components/DocumentPrint";
import { useOpname, useOpnameAction, useSaveCounts, type Opname } from "../warehouse.api";
import { generalError, OPNAME_TONE } from "../lib";

type Draft = Record<string, { countedQty: string; note: string }>;
const isQty = (v: string) => v === "" || /^\d+(\.\d+)?$/.test(v);

export function OpnamePage() {
  const { id } = useParams();
  const { t } = useTranslation("warehouse");
  const navigate = useNavigate();
  const refs = useWarehouseRefs();
  const labels = useInventoryLabels();
  const canWrite = useHasPermission("warehouse.opname.write");
  const query = useOpname(id);
  const save = useSaveCounts();
  const action = useOpnameAction();
  const partRows = partQueries.useLookup().data?.rows;
  const partOf = useMemo(() => new Map((partRows ?? []).map((p) => [p.id, p])), [partRows]);
  const [draft, setDraft] = useState<Draft>({});
  const [blind, setBlind] = useState(false);
  const [printing, setPrinting] = useState<"sheet" | "report" | null>(null);
  const [confirmPost, setConfirmPost] = useState(false);
  const opname = query.data;

  useEffect(() => {
    if (opname) setDraft(Object.fromEntries(opname.lines.map((l) => [l.partId, { countedQty: l.countedQty ?? "", note: l.note ?? "" }])));
  }, [opname]);

  if (query.isPending) return <LoadingState variant="page" />;
  if (query.isError || !opname) return <ErrorState title={t("opname.notFound")} description={query.error?.message} />;

  const editable = canWrite && (opname.status === "draft" || opname.status === "counting") && (refs.isSuperadmin || refs.myBranchId === opname.branchId);
  const mayAct = canWrite && (refs.isSuperadmin || refs.myBranchId === opname.branchId);
  const dirty = opname.lines.some((l) => (draft[l.partId]?.countedQty ?? "") !== (l.countedQty ?? "") || (draft[l.partId]?.note ?? "") !== (l.note ?? ""));
  const invalid = Object.values(draft).some((d) => !isQty(d.countedQty));
  const counted = opname.lines.filter((l) => (draft[l.partId]?.countedQty ?? "") !== "").length;

  const diffOf = (partId: string, systemQty: string) => {
    const c = draft[partId]?.countedQty ?? "";
    return c === "" ? null : (roundDecimal(subtractDecimal(c, systemQty) ?? "0", 4) ?? "0");
  };
  const priceOf = (partId: string) => partOf.get(partId)?.avgPrice ?? "0";
  const diffs = opname.lines.map((l) => ({ line: l, diff: diffOf(l.partId, l.systemQty) }));
  const diffLines = diffs.filter((d) => d.diff !== null && Number(d.diff) !== 0);
  const diffValue = roundDecimal(sumDecimals(diffLines.map((d) => multiplyDecimal(d.diff!, priceOf(d.line.partId)) ?? "0")) ?? "0", 2) ?? "0";

  const persist = (then?: () => void) =>
    save.mutate(
      { id: opname.id, counts: opname.lines.map((l) => ({ partId: l.partId, countedQty: draft[l.partId]?.countedQty || null, note: draft[l.partId]?.note || undefined })) },
      { onSuccess: () => (then ? then() : toast.success(t("opname.saved"))) },
    );
  const run = (kind: "start" | "review" | "reopen" | "post" | "cancel") =>
    action.mutate({ id: opname.id, action: kind }, { onSuccess: () => toast.success(t(`opname.done.${kind}`, { number: opname.number })) });

  return (
    <PageLayout
      title={opname.number}
      headerActions={
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="ghost" onClick={() => navigate("/warehouse/opname")}>
            <ArrowLeft />
            {t("back")}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setPrinting("sheet")}>
            <Printer />
            {t("opname.printSheet")}
          </Button>
          {opname.status === "review" || opname.status === "posted" ? (
            <Button size="sm" variant="outline" onClick={() => setPrinting("report")}>
              <Printer />
              {t("opname.printReport")}
            </Button>
          ) : null}
        </div>
      }
      footerActions={
        mayAct ? (
          <div className="flex flex-wrap justify-end gap-2">
            {opname.status !== "posted" && opname.status !== "cancelled" ? (
              <Button size="sm" variant="ghost" onClick={() => run("cancel")} disabled={action.isPending}>
                <X />
                {t("opname.cancel")}
              </Button>
            ) : null}
            {opname.status === "draft" ? (
              <Button size="sm" onClick={() => run("start")} disabled={action.isPending}>
                <ClipboardText />
                {t("opname.start")}
              </Button>
            ) : null}
            {editable ? (
              <Button size="sm" variant="outline" onClick={() => persist()} disabled={!dirty || invalid || save.isPending}>
                <FloppyDisk />
                {t("opname.save")}
              </Button>
            ) : null}
            {opname.status === "counting" ? (
              <Button size="sm" onClick={() => (dirty ? persist(() => run("review")) : run("review"))} disabled={invalid || counted === 0 || action.isPending}>
                {t("opname.toReview")}
              </Button>
            ) : null}
            {opname.status === "review" ? (
              <>
                <Button size="sm" variant="outline" onClick={() => run("reopen")} disabled={action.isPending}>
                  {t("opname.reopen")}
                </Button>
                <Button size="sm" onClick={() => setConfirmPost(true)} disabled={action.isPending}>
                  <CheckCircle />
                  {t("opname.post")}
                </Button>
              </>
            ) : null}
          </div>
        ) : undefined
      }
      banner={
        <>
          {generalError(action.error ?? save.error) ? <MessageStrip tone="danger">{generalError(action.error ?? save.error)}</MessageStrip> : null}
          {opname.movedSinceSnapshot.length ? <MessageStrip tone="warning">{t("opname.movedWarning", { count: opname.movedSinceSnapshot.length })}</MessageStrip> : null}
        </>
      }
    >
      <div className="space-y-6">
        <Section id="info" title={t("opname.info")} actions={<Status status={{ id: opname.status, label: t(`opname.status.${opname.status}`), tone: OPNAME_TONE[opname.status] }} />}>
          <FieldGroup
            columns={4}
            fields={[
              { id: "branch", label: t("fields.branch"), value: refs.branchName(opname.branchId) },
              { id: "store", label: t("fields.store"), value: labels.store(opname.store) },
              { id: "scope", label: t("opname.scope"), value: [opname.categoryId ? refs.categoryName(opname.categoryId) : t("opname.allCategories"), opname.locationName].filter(Boolean).join(" · ") },
              { id: "by", label: t("opname.created"), value: opname.created.userName },
            ]}
          />
        </Section>

        <div className="grid gap-3 sm:grid-cols-4">
          <StatCard label={t("opname.cards.lines")} value={String(opname.lines.length)} />
          <StatCard label={t("opname.cards.counted")} value={`${counted} / ${opname.lines.length}`} />
          <StatCard label={t("opname.cards.diffLines")} value={String(diffLines.length)} />
          <StatCard label={t("opname.cards.diffValue")} value={<Money value={opname.status === "posted" ? (roundDecimal(sumDecimals((opname.adjustments ?? []).map((a) => a.value)) ?? "0", 2) ?? "0") : diffValue} />} />
        </div>

        <Section
          id="lines"
          title={opname.status === "review" || opname.status === "posted" ? t("opname.diffTitle") : t("opname.sheetTitle")}
          flush
          actions={
            editable ? (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={blind} onChange={(e) => setBlind(e.target.checked)} />
                {t("opname.blind")}
              </label>
            ) : null
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-4 py-2 font-medium">{t("columns.part")}</th>
                  <th className="px-4 py-2 text-right font-medium">{t("opname.systemQty")}</th>
                  <th className="px-4 py-2 text-right font-medium">{t("opname.countedQty")}</th>
                  <th className="px-4 py-2 text-right font-medium">{t("opname.diff")}</th>
                  <th className="hidden px-4 py-2 text-right font-medium md:table-cell">{t("opname.diffValue")}</th>
                  <th className="hidden px-4 py-2 font-medium lg:table-cell">{t("fields.note")}</th>
                </tr>
              </thead>
              <tbody>
                {diffs.map(({ line, diff }) => {
                  const p = partOf.get(line.partId);
                  const d = draft[line.partId] ?? { countedQty: "", note: "" };
                  return (
                    <tr key={line.partId} className="border-b border-border last:border-0">
                      <td className="px-4 py-2">
                        <span className="font-medium">{p?.name ?? line.partId}</span>
                        <span className="block text-xs text-muted-foreground">
                          <Code value={p?.code ?? ""} /> {refs.uomCode(p?.uomId)}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-right">{blind && editable ? <span className="text-muted-foreground">•••</span> : <Qty value={line.systemQty} />}</td>
                      <td className="px-4 py-2 text-right">
                        {editable ? (
                          <Input
                            inputMode="decimal"
                            aria-label={t("opname.countedQty")}
                            value={d.countedQty}
                            onChange={(e) => setDraft((cur) => ({ ...cur, [line.partId]: { ...d, countedQty: e.target.value.replace(",", ".") } }))}
                            className={`ml-auto w-24 text-right ${isQty(d.countedQty) ? "" : "border-danger"}`}
                          />
                        ) : line.countedQty === null ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          <Qty value={line.countedQty} />
                        )}
                      </td>
                      <td className="px-4 py-2 text-right">
                        {diff === null || (blind && editable) ? <span className="text-muted-foreground">—</span> : <Qty value={diff} sign="always" tone={Number(diff) < 0 ? "danger" : Number(diff) > 0 ? "success" : "muted"} />}
                      </td>
                      <td className="hidden px-4 py-2 text-right md:table-cell">
                        {diff === null || Number(diff) === 0 || (blind && editable) ? <span className="text-muted-foreground">—</span> : <Money value={roundDecimal(multiplyDecimal(diff, priceOf(line.partId)) ?? "0", 2) ?? "0"} />}
                      </td>
                      <td className="hidden px-4 py-2 lg:table-cell">
                        {editable ? (
                          <Input aria-label={t("fields.note")} value={d.note} onChange={(e) => setDraft((cur) => ({ ...cur, [line.partId]: { ...d, note: e.target.value } }))} />
                        ) : (
                          <span className="text-muted-foreground">{line.note ?? ""}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Section>
      </div>

      <ConfirmDialog
        open={confirmPost}
        onOpenChange={setConfirmPost}
        title={t("opname.postTitle")}
        description={t("opname.postDescription", { lines: diffLines.length })}
        confirmLabel={t("opname.post")}
        isPending={action.isPending}
        onConfirm={() => {
          setConfirmPost(false);
          run("post");
        }}
      />

      <PrintPreview open={printing !== null} onClose={() => setPrinting(null)} documentNumber={opname.number}>
        <OpnamePrint opname={opname} kind={printing ?? "sheet"} partOf={partOf} />
      </PrintPreview>
    </PageLayout>
  );
}

function OpnamePrint({ opname, kind, partOf }: { opname: Opname; kind: "sheet" | "report"; partOf: Map<string, { code: string; name: string; uomId: string; avgPrice: string }> }) {
  const { t } = useTranslation("warehouse");
  const refs = useWarehouseRefs();
  const labels = useInventoryLabels();
  const { formatDate } = useFormatters();
  const report = kind === "report";
  const rows = report ? opname.lines.filter((l) => l.countedQty !== null) : opname.lines;
  return (
    <div className="space-y-4 text-sm">
      <div>
        <h2 className="text-lg font-semibold">{report ? t("opname.reportTitle") : t("opname.sheetPrintTitle")}</h2>
        <p className="text-muted-foreground">
          {refs.branchName(opname.branchId)} · {labels.store(opname.store)}
          {opname.categoryId ? ` · ${refs.categoryName(opname.categoryId)}` : ""}
          {opname.locationName ? ` · ${opname.locationName}` : ""} · {formatDate(opname.snapshotAt)}
        </p>
      </div>
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-foreground text-left">
            <th className="py-1 pr-2">#</th>
            <th className="py-1 pr-2">{t("opname.print.code")}</th>
            <th className="py-1 pr-2">{t("columns.part")}</th>
            <th className="py-1 pr-2">{t("opname.print.uom")}</th>
            {report ? <th className="py-1 pr-2 text-right">{t("opname.systemQty")}</th> : null}
            <th className="py-1 pr-2 text-right">{t("opname.countedQty")}</th>
            {report ? <th className="py-1 pr-2 text-right">{t("opname.diff")}</th> : null}
            {report ? <th className="py-1 text-right">{t("opname.diffValue")}</th> : <th className="py-1">{t("fields.note")}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((l, i) => {
            const p = partOf.get(l.partId);
            const diff = l.countedQty === null ? null : (roundDecimal(subtractDecimal(l.countedQty, l.systemQty) ?? "0", 4) ?? "0");
            return (
              <tr key={l.partId} className="border-b border-border">
                <td className="py-1 pr-2">{i + 1}</td>
                <td className="py-1 pr-2 font-mono">{p?.code}</td>
                <td className="py-1 pr-2">{p?.name}</td>
                <td className="py-1 pr-2">{refs.uomCode(p?.uomId)}</td>
                {report ? (
                  <td className="py-1 pr-2 text-right">
                    <Qty value={l.systemQty} />
                  </td>
                ) : null}
                <td className="py-1 pr-2 text-right">{report && l.countedQty !== null ? <Qty value={l.countedQty} /> : <span className="inline-block w-16 border-b border-dotted border-foreground">&nbsp;</span>}</td>
                {report ? (
                  <td className="py-1 pr-2 text-right">
                    <Qty value={diff ?? "0"} sign="always" />
                  </td>
                ) : null}
                {report ? (
                  <td className="py-1 text-right">
                    <Money value={roundDecimal(multiplyDecimal(diff ?? "0", p?.avgPrice ?? "0") ?? "0", 2) ?? "0"} />
                  </td>
                ) : (
                  <td className="py-1">&nbsp;</td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="grid grid-cols-2 gap-8 pt-10 text-center">
        <div>
          <div className="h-16" />
          <div className="border-t border-foreground pt-1">{t("opname.print.counter")}</div>
        </div>
        <div>
          <div className="h-16" />
          <div className="border-t border-foreground pt-1">{t("opname.print.head")}</div>
        </div>
      </div>
    </div>
  );
}
