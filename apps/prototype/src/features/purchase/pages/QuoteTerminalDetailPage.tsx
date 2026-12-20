/**
 * @floorplan P-04 — One record, in full, with everything that hangs off it.
 * @reference /design/floorplans/object-page
 *
 * Pembelian — Terminal penawaran satu permintaan: link vendor, tabel penawaran masuk, rangkuman +
 * kesimpulan editable, minta negosiasi, dan pembuatan PO dari penawaran terpilih.
 */
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Check, Copy, Eye, FilePdf, Link as LinkIcon, Lock, Repeat, ShoppingCart } from "@phosphor-icons/react";
import { Badge, Button, Code, Money, PageLayout, Section, Status, Textarea } from "@ozwals/ui";
import { ConfirmDialog, ErrorState, LoadingState, MessageStrip } from "@ozwals/platform-ui";
import { useFormatters } from "@ozwals/utils";
import { toast } from "sonner";
import { useQuoteTerminal, useQuoteTerminalAction, type QuoteSubmission } from "../quote-terminal.api";
import { QuotePdfPreview } from "../components/QuotePdfPreview";

type Stage = "waiting" | "received" | "negotiation" | "ready" | "ordered";
const TONE: Record<Stage, "neutral" | "info" | "warning" | "success"> = {
  waiting: "neutral",
  received: "info",
  negotiation: "warning",
  ready: "success",
  ordered: "success",
};

export function QuoteTerminalDetailPage() {
  const { id } = useParams();
  const { t } = useTranslation("purchase");
  const navigate = useNavigate();
  const { formatDate } = useFormatters();
  const query = useQuoteTerminal(id);
  const action = useQuoteTerminalAction();
  const [conclusion, setConclusion] = useState("");
  const [confirmPo, setConfirmPo] = useState<QuoteSubmission | null>(null);
  const [preview, setPreview] = useState<QuoteSubmission | null>(null);

  const data = query.data;
  const activeRound = data?.rounds.find((r) => r.status === "open");
  const latestRound = data?.rounds[0];

  const current = useMemo(() => {
    if (!data) return [];
    const roundId = activeRound?.id ?? latestRound?.id;
    return data.submissions.filter((s) => s.roundId === roundId);
  }, [data, activeRound, latestRound]);

  useEffect(() => {
    setConclusion(data?.conclusion?.text ?? "");
  }, [data]);

  if (query.isPending) return <LoadingState variant="page" />;
  if (query.isError || !data) return <ErrorState title={t("terminal.notFound")} description={query.error?.message} />;

  const request = data.request;
  const stage: Stage = data.po ? "ordered" : current.length === 0 ? "waiting" : (latestRound?.round ?? 0) >= 1 ? "negotiation" : activeRound ? "received" : "ready";

  const historyLines = (request.priceHistory ?? []).flatMap((h, i) =>
    request.lines
      .filter((l) => l.partCode === (request.lines[0]?.partCode ?? ""))
      .map((l) => ({ key: `h-${i}-${l.partCode}`, partCode: l.partCode, partName: l.partName, vendorName: h.vendorName, poNumber: h.poNumber, qty: h.qty, unitPrice: h.unitPrice, date: h.date })),
  );

  const cheapest = [...current].sort((a, b) => Number(a.total) - Number(b.total))[0];
  const fastest = [...current].sort((a, b) => a.leadTimeDays - b.leadTimeDays)[0];
  const minTotal = cheapest ? Number(cheapest.total) : 0;
  const linkUrl = activeRound ? `${window.location.origin}/vendor/quote/${activeRound.token}` : "";

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(linkUrl);
      toast.success(t("terminal.linkCopied"));
    } catch {
      toast.error(t("terminal.linkCopyFailed"));
    }
  };

  return (
    <PageLayout
      title={request.originLabel}
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          <Status status={{ id: stage, label: t(`terminal.stage.${stage}`), tone: TONE[stage] }} />
          <Button size="sm" variant="ghost" onClick={() => navigate("/purchase/quotes")}>
            <ArrowLeft /> {t("terminal.back")}
          </Button>
        </div>
      }
      banner={
        <>
          {action.error ? <MessageStrip tone="danger">{action.error.message}</MessageStrip> : null}
          {data.po ? <MessageStrip tone="success">{t("terminal.poCreated", { number: data.po.number })}</MessageStrip> : null}
          {!activeRound && current.length ? <MessageStrip tone="info">{t("terminal.linkClosedHint")}</MessageStrip> : null}
        </>
      }
      footerActions={
        <div className="flex flex-wrap justify-end gap-2">
          {!data.po ? (
            <Button
              size="sm"
              variant="outline"
              disabled={!current.length || action.isPending}
              onClick={() =>
                action.mutate(
                  { requestId: request.id, action: "negotiate" },
                  { onSuccess: (r) => toast.success(t("terminal.negotiationCreated", { n: (r as { round: number }).round })) },
                )
              }
            >
              <Repeat /> {t("terminal.negotiate")}
            </Button>
          ) : null}
        </div>
      }
      aside={
        <div className="space-y-6">
          <Section id="request" title={t("terminal.requestInfo")} variant="plain">
            <dl className="space-y-2 text-sm">
              <Row label={t("columns.number")} value={<Code value={request.number} />} />
              <Row label={t("terminal.destination")} value={request.destinationLabel} />
              <Row label={t("terminal.items")} value={String(request.lines.length)} />
              <Row label={t("terminal.round")} value={latestRound ? t("terminal.roundN", { n: latestRound.round }) : "—"} />
            </dl>
          </Section>

          <Section id="link" title={t("terminal.link")} variant="plain">
            {activeRound ? (
              <div className="space-y-2 text-sm">
                <p className="break-all rounded-[var(--radius-input)] border border-border bg-surface-muted/50 px-2 py-1 text-xs">{linkUrl}</p>
                <p className="text-xs text-muted-foreground">{t("terminal.expiresAt", { date: formatDate(activeRound.expiresAt) })}</p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={copyLink}>
                    <Copy /> {t("terminal.copy")}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={action.isPending}
                    onClick={() => action.mutate({ requestId: request.id, action: "close" }, { onSuccess: () => toast.success(t("terminal.linkClosed")) })}
                  >
                    <Lock /> {t("terminal.close")}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-sm">
                <p className="text-xs text-muted-foreground">{t("terminal.noLink")}</p>
                <Button
                  size="sm"
                  disabled={action.isPending}
                  onClick={() => action.mutate({ requestId: request.id, action: "link" }, { onSuccess: () => toast.success(t("terminal.linkCreated")) })}
                >
                  <LinkIcon /> {t("terminal.createLink")}
                </Button>
              </div>
            )}
          </Section>
        </div>
      }
    >
      <div className="space-y-6">
        <Section id="items" title={t("terminal.requestItems")} flush>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">{t("columns.code")}</th>
                  <th className="py-2 pr-3 font-medium">{t("columns.part")}</th>
                  <th className="py-2 pr-4 text-right font-medium">{t("columns.qty")}</th>
                </tr>
              </thead>
              <tbody>
                {request.lines.map((l) => (
                  <tr key={l.id} className="border-t border-border">
                    <td className="px-4 py-2"><Code value={l.partCode} /></td>
                    <td className="py-2 pr-3">{l.partName}</td>
                    <td className="py-2 pr-4 text-right tabular-nums">{l.qty} {l.uom}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="quotes" title={t("terminal.quotesTitle", { count: current.length })}>
          {current.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("terminal.noQuotes")}</p>
          ) : (
            <div className="space-y-4">
              {/* Galeri thumbnail penawaran */}
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {current.map((s) => {
                  const diffPct = minTotal > 0 ? ((Number(s.total) - minTotal) / minTotal) * 100 : 0;
                  return (
                    <article
                      key={`thumb-${s.id}`}
                      className={`group rounded-[var(--radius-card)] border bg-surface p-3 transition-shadow hover:shadow-raised ${cheapest?.id === s.id ? "border-success/60" : "border-border"}`}
                    >
                      <button type="button" onClick={() => setPreview(s)} className="block w-full text-left">
                        {/* Pratinjau mini halaman PDF */}
                        <div className="relative h-32 overflow-hidden rounded-[var(--radius-sm)] border border-border bg-surface-muted/40 p-2">
                          <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                            <span className="inline-flex items-center gap-1"><FilePdf /> PDF</span>
                            <span>{s.round === 0 ? t("terminal.roundInitial") : t("terminal.roundN", { n: s.round })}</span>
                          </div>
                          <div className="mt-1 space-y-0.5">
                            {s.items.slice(0, 4).map((l) => (
                              <div key={l.partCode} className="flex justify-between gap-2 text-[10px]">
                                <span className="truncate text-muted-foreground">{l.partName}</span>
                                <span className="shrink-0 tabular-nums text-muted-foreground">{l.qty}</span>
                              </div>
                            ))}
                            {s.items.length > 4 ? <div className="text-[10px] text-muted-foreground">+{s.items.length - 4}</div> : null}
                          </div>
                          <div className="absolute inset-x-2 bottom-2 flex items-center justify-between border-t border-border pt-1 text-[10px] font-medium">
                            <span>{s.vendorName}</span>
                            <span className="tabular-nums"><Money value={s.total} inline /></span>
                          </div>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-medium">{s.vendorName}</span>
                          {cheapest?.id === s.id ? <Badge variant="success" size="compact">{t("terminal.cheapest")}</Badge> : null}
                          {fastest?.id === s.id ? <Badge variant="info" size="compact">{t("terminal.fastest")}</Badge> : null}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                          <span>{s.leadTimeDays} {t("terminal.days")}</span>
                          <span>{s.paymentTermDays} {t("terminal.days")}</span>
                          <span className={diffPct === 0 ? "text-success-on-tint" : undefined}>
                            {diffPct === 0 ? t("terminal.cheapest") : `+${diffPct.toFixed(1)}%`}
                          </span>
                        </div>
                      </button>
                      <div className="mt-2 flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => setPreview(s)}>
                          <Eye /> {t("terminal.preview")}
                        </Button>
                        {data.po ? null : (
                          <Button size="sm" disabled={action.isPending} onClick={() => setConfirmPo(s)}>
                            <ShoppingCart /> {t("terminal.createPo")}
                          </Button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Perbandingan harga per item */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3 font-medium">{t("columns.part")}</th>
                      <th className="py-2 pr-3 text-right font-medium">{t("columns.qty")}</th>
                      {current.map((s) => (
                        <th key={`h-${s.id}`} className="py-2 pl-3 text-right font-medium">{s.vendorName}</th>
                      ))}
                      <th className="py-2 pl-3 text-right font-medium">{t("terminal.bestPrice")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {request.lines.map((l) => {
                      const cells = current.map((s) => s.items.find((i) => i.partCode === l.partCode));
                      const prices = cells.map((c) => Number(c?.unitPrice ?? 0)).filter((n) => n > 0);
                      const best = prices.length ? Math.min(...prices) : 0;
                      return (
                        <tr key={l.id} className="border-t border-border">
                          <td className="py-1.5 pr-3">
                            <span className="font-medium">{l.partName}</span>
                            <Code value={l.partCode} />
                          </td>
                          <td className="py-1.5 pr-3 text-right tabular-nums">{l.qty} {l.uom}</td>
                          {cells.map((c, i) => (
                            <td key={`c-${current[i]!.id}`} className="py-1.5 pl-3 text-right tabular-nums">
                              {c ? (
                                <span className={Number(c.unitPrice) === best ? "font-medium text-success-on-tint" : undefined}>
                                  <Money value={c.unitPrice} />
                                </span>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                          ))}
                          <td className="py-1.5 pl-3 text-right tabular-nums">
                            {best ? <Money value={String(best)} weight="medium" /> : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-muted-foreground">{t("terminal.compareHint")}</p>

              {/* Riwayat pembelian sebelumnya per item */}
              <div>
                <p className="mb-2 text-sm font-medium">{t("terminal.historyTitle")}</p>
                {historyLines.length === 0 ? (
                  <p className="text-xs text-muted-foreground">{t("terminal.historyEmpty")}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="text-left text-xs text-muted-foreground">
                        <tr>
                          <th className="py-2 pr-3 font-medium">{t("columns.part")}</th>
                          <th className="py-2 pr-3 font-medium">{t("terminal.historyVendor")}</th>
                          <th className="py-2 pr-3 font-medium">{t("terminal.historyPo")}</th>
                          <th className="py-2 pr-3 text-right font-medium">{t("terminal.historyQty")}</th>
                          <th className="py-2 pr-3 text-right font-medium">{t("columns.price")}</th>
                          <th className="py-2 text-right font-medium">{t("terminal.historyDate")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {historyLines.map((h) => (
                          <tr key={h.key} className="border-t border-border">
                            <td className="py-1.5 pr-3">
                              <span className="font-medium">{h.partName}</span>
                              <Code value={h.partCode} />
                            </td>
                            <td className="py-1.5 pr-3">{h.vendorName}</td>
                            <td className="py-1.5 pr-3"><Code value={h.poNumber} /></td>
                            <td className="py-1.5 pr-3 text-right tabular-nums">{h.qty}</td>
                            <td className="py-1.5 pr-3 text-right tabular-nums"><Money value={h.unitPrice} /></td>
                            <td className="py-1.5 text-right text-xs text-muted-foreground">{formatDate(h.date)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </Section>

        <Section id="conclusion" title={t("terminal.conclusion")}>
          {current.length ? (
            <div className="space-y-2">
              <div className="grid gap-3 sm:grid-cols-3">
                <Summary label={t("terminal.summary.cheapest")} value={cheapest ? `${cheapest.vendorName}` : "—"} note={cheapest ? `Rp ${Number(cheapest.total).toLocaleString("id-ID")}` : undefined} />
                <Summary label={t("terminal.summary.fastest")} value={fastest ? fastest.vendorName : "—"} note={fastest ? `${fastest.leadTimeDays} ${t("terminal.days")}` : undefined} />
                <Summary label={t("terminal.summary.spread")} value={`${current.length}`} note={t("terminal.summary.spreadHint")} />
              </div>
              <Textarea value={conclusion} onChange={(e) => setConclusion(e.target.value)} rows={5} aria-label={t("terminal.conclusion")} />
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  {data.conclusion ? t("terminal.conclusionBy", { by: data.conclusion.updatedBy, date: formatDate(data.conclusion.updatedAt) }) : t("terminal.conclusionEmpty")}
                </span>
                <Button
                  size="sm"
                  disabled={action.isPending}
                  onClick={() => action.mutate({ requestId: request.id, action: "conclusion", text: conclusion }, { onSuccess: () => toast.success(t("terminal.conclusionSaved")) })}
                >
                  <Check /> {t("terminal.saveConclusion")}
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t("terminal.conclusionWaiting")}</p>
          )}
        </Section>

        <Section id="rounds" title={t("terminal.history")} flush>
          <div className="divide-y divide-border">
            {data.rounds.map((r) => {
              const subs = data.submissions.filter((s) => s.roundId === r.id);
              return (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={r.round ? "warning" : "neutral"} size="compact">
                      {r.round ? t("terminal.roundN", { n: r.round }) : t("terminal.roundInitial")}
                    </Badge>
                    <span className="text-muted-foreground">{t("terminal.historyQuotes", { count: subs.length })}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {formatDate(r.createdAt)} · {r.status === "open" ? t("terminal.open") : t("terminal.closed")}
                    {r.closedBy ? ` · ${r.closedBy}` : ""}
                  </span>
                </div>
              );
            })}
          </div>
        </Section>
      </div>

      <QuotePdfPreview submission={preview} requestNumber={request.number} onClose={() => setPreview(null)} />

      <ConfirmDialog
        open={!!confirmPo}
        onOpenChange={() => setConfirmPo(null)}
        title={t("terminal.poConfirmTitle")}
        description={confirmPo ? t("terminal.poConfirm", { vendor: confirmPo.vendorName, total: `Rp ${Number(confirmPo.total).toLocaleString("id-ID")}` }) : ""}
        confirmLabel={t("terminal.createPo")}
        isPending={action.isPending}
        onConfirm={() =>
          confirmPo &&
          action.mutate(
            { requestId: request.id, action: "createPo", quoteId: confirmPo.id },
            {
              onSuccess: (po) => {
                setConfirmPo(null);
                toast.success(t("terminal.poCreatedToast", { number: (po as { number: string }).number }));
                navigate("/purchase/orders");
              },
            },
          )
        }
      />
    </PageLayout>
  );
}

function Summary({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-border bg-surface-muted/40 px-3 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm font-semibold">{value}</p>
      {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}
