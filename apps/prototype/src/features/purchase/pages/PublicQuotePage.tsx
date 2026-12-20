/**
 * @floorplan P-07 — A terminal: one action, standing up, no chrome.
 * @reference /design/floorplans/terminal
 *
 * Halaman penawaran vendor — di luar layout aplikasi, tanpa login. Vendor cukup mengunggah PDF;
 * sistem membacanya otomatis menjadi rincian harga, dan vendor boleh mengoreksi bila ada salah baca.
 */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import { CheckCircle, FilePdf, Paperclip, Sparkle, WarningCircle } from "@phosphor-icons/react";
import { Badge, Button, Code, Input, Money, Qty } from "@ozwals/ui";
import { MessageStrip } from "@ozwals/platform-ui";
import { ApiError } from "@ozwals/api-client";
import { usePublicQuote, useReadPublicQuotePdf, useSubmitPublicQuote, type ParsedQuotePreview } from "../quote-terminal.api";

export function PublicQuotePage() {
  const { token } = useParams();
  const { t } = useTranslation("purchase");
  const query = usePublicQuote(token);
  const read = useReadPublicQuotePdf();
  const submit = useSubmitPublicQuote();

  const [vendorName, setVendorName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileDataUrl, setFileDataUrl] = useState<string | undefined>();
  const [parsed, setParsed] = useState<ParsedQuotePreview | null>(null);
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [leadTime, setLeadTime] = useState("0");
  const [term, setTerm] = useState("0");
  const [edited, setEdited] = useState(false);

  const data = query.data;
  const error = (submit.error ?? read.error) instanceof ApiError ? ((submit.error ?? read.error) as ApiError) : null;
  const fe = (field: string) => error?.fieldErrors?.[field]?.[0];
  const sent = submit.isSuccess;

  const onFile = async (picked: File | null) => {
    setFile(picked);
    setParsed(null);
    setPrices({});
    setEdited(false);
    if (!picked || !/\.pdf$/i.test(picked.name)) return;
    // Baca file sebagai data URL supaya Purchasing bisa membuka PDF aslinya.
    const dataUrl = await new Promise<string | undefined>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : undefined);
      reader.onerror = () => resolve(undefined);
      reader.readAsDataURL(picked);
    });
    setFileDataUrl(dataUrl);
    read.mutate(
      { token: token!, body: { fileName: picked.name, fileSize: picked.size, fileType: picked.type || "application/pdf" } },
      {
        onSuccess: (res) => {
          setParsed(res);
          setPrices(Object.fromEntries(res.items.map((i) => [i.partCode, i.unitPrice])));
          setLeadTime(String(res.leadTimeDays));
          setTerm(String(res.paymentTermDays));
        },
      },
    );
  };

  const changePrice = (partCode: string, value: string) => {
    setEdited(true);
    setPrices((cur) => ({ ...cur, [partCode]: value.replace(/[^\d.]/g, "") }));
  };

  const totalNow = parsed ? parsed.items.reduce((n, i) => n + Number(i.qty) * Number(prices[i.partCode] ?? i.unitPrice), 0) : 0;
  const valid = vendorName.trim().length > 0 && !!file && !!parsed && totalNow > 0;

  return (
    <div className="min-h-screen bg-surface-muted/40 px-4 py-10">
      <div className="mx-auto w-full max-w-4xl space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{t("vendorPage.brand")}</p>
            <h1 className="text-xl font-semibold">{t("vendorPage.title")}</h1>
          </div>
          {data ? <Badge variant={data.expired ? "danger" : "success"}>{data.expired ? t("vendorPage.closed") : t("vendorPage.open")}</Badge> : null}
        </header>

        {query.isPending ? <p className="text-sm text-muted-foreground">{t("vendorPage.loading")}</p> : null}
        {query.isError ? <MessageStrip tone="danger">{t("vendorPage.invalidLink")}</MessageStrip> : null}

        {data ? (
          <div className="space-y-4">
            <section className="rounded-[var(--radius-card)] border border-border bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Code value={data.request.number} />
                  <p className="mt-1 text-base font-semibold">{data.request.title}</p>
                  <p className="text-sm text-muted-foreground">{t("vendorPage.deliverTo", { destination: data.request.destinationLabel })}</p>
                </div>
                <div className="text-right text-xs text-muted-foreground">
                  <p>{t("vendorPage.roundLabel", { n: data.round.round })}</p>
                  <p>{t("vendorPage.validUntil", { date: new Date(data.round.expiresAt).toLocaleDateString() })}</p>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="pb-2 pr-3 font-medium">{t("columns.code")}</th>
                      <th className="pb-2 pr-3 font-medium">{t("columns.part")}</th>
                      <th className="pb-2 text-right font-medium">{t("columns.qty")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((l) => (
                      <tr key={l.partCode} className="border-t border-border">
                        <td className="py-1.5 pr-3"><Code value={l.partCode} /></td>
                        <td className="py-1.5 pr-3">{l.partName}</td>
                        <td className="py-1.5 text-right tabular-nums"><Qty value={l.qty} uom={l.uom} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {data.expired ? (
              <MessageStrip tone="warning">{t("vendorPage.expiredHint")}</MessageStrip>
            ) : sent ? (
              <section className="rounded-[var(--radius-card)] border border-success/40 bg-success/10 p-4 text-sm">
                <p className="flex items-center gap-2 font-medium text-success-on-tint">
                  <CheckCircle weight="fill" /> {t("vendorPage.successTitle")}
                </p>
                <p className="mt-1 text-muted-foreground">{t("vendorPage.successHint")}</p>
                <Button size="sm" variant="outline" className="mt-3" onClick={() => { submit.reset(); setParsed(null); setFile(null); setPrices({}); }}>
                  {t("vendorPage.sendAnother")}
                </Button>
              </section>
            ) : (
              <section className="space-y-4 rounded-[var(--radius-card)] border border-border bg-surface p-4">
                {error && !error.fieldErrors ? <MessageStrip tone="danger">{error.message}</MessageStrip> : null}

                <label className="block text-sm">
                  <span className="mb-1 block font-medium">{t("vendorPage.company")}</span>
                  <Input value={vendorName} onChange={(e) => setVendorName(e.target.value)} placeholder={t("vendorPage.companyPlaceholder")} />
                  {fe("vendorName") ? <span className="mt-1 block text-xs text-danger">{fe("vendorName")}</span> : null}
                </label>

                <div className="text-sm">
                  <span className="mb-1 block font-medium">{t("vendorPage.pdf")}</span>
                  <label className="flex cursor-pointer items-center gap-2 rounded-[var(--radius-input)] border border-dashed border-border px-3 py-2 text-muted-foreground hover:bg-interactive-hover">
                    {file ? <FilePdf /> : <Paperclip />}
                    <span className="truncate">{file ? file.name : t("vendorPage.pdfHint")}</span>
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      className="hidden"
                      onChange={(e) => void onFile(e.target.files?.[0] ?? null)}
                    />
                  </label>
                  {fe("fileName") ? <span className="mt-1 block text-xs text-danger">{fe("fileName")}</span> : null}
                  <p className="mt-1 text-xs text-muted-foreground">{t("vendorPage.pdfAuto")}</p>
                </div>

                {read.isPending ? (
                  <MessageStrip tone="info">{t("vendorPage.reading")}</MessageStrip>
                ) : null}

                {parsed ? (
                  <div className="space-y-3">
                    <MessageStrip tone={parsed.confidence >= 0.85 ? "success" : "warning"}>
                      <span className="inline-flex items-center gap-1.5">
                        <Sparkle /> {t("vendorPage.readResult", { pct: Math.round(parsed.confidence * 100) })}
                      </span>
                    </MessageStrip>
                    {parsed.notes.length ? (
                      <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
                        {parsed.notes.map((n, i) => <li key={i}>{n}</li>)}
                      </ul>
                    ) : null}

                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="text-left text-xs text-muted-foreground">
                          <tr>
                            <th className="pb-2 pr-3 font-medium">{t("columns.part")}</th>
                            <th className="pb-2 pr-3 text-right font-medium">{t("columns.qty")}</th>
                            <th className="pb-2 pr-3 text-right font-medium">{t("vendorPage.unitPrice")}</th>
                            <th className="pb-2 text-right font-medium">{t("columns.total")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {parsed.items.map((l) => {
                            const price = prices[l.partCode] ?? l.unitPrice;
                            return (
                              <tr key={l.partCode} className="border-t border-border">
                                <td className="py-1.5 pr-3">
                                  <span className="font-medium">{l.partName}</span>
                                  <Code value={l.partCode} />
                                </td>
                                <td className="py-1.5 pr-3 text-right tabular-nums">{l.qty} {l.uom}</td>
                                <td className="py-1.5 pr-3 text-right">
                                  <Input
                                    aria-label={`${l.partCode} ${t("vendorPage.unitPrice")}`}
                                    inputMode="decimal"
                                    value={price}
                                    onChange={(e) => changePrice(l.partCode, e.target.value)}
                                    className="ml-auto w-28 text-right tabular-nums"
                                  />
                                </td>
                                <td className="py-1.5 text-right tabular-nums">
                                  <Money value={String(Math.round(Number(l.qty) * Number(price || 0)))} />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className="block text-sm">
                        <span className="mb-1 block font-medium">{t("vendorPage.leadTime")}</span>
                        <Input inputMode="numeric" value={leadTime} onChange={(e) => { setEdited(true); setLeadTime(e.target.value.replace(/\D/g, "")); }} />
                      </label>
                      <label className="block text-sm">
                        <span className="mb-1 block font-medium">{t("vendorPage.term")}</span>
                        <Input inputMode="numeric" value={term} onChange={(e) => { setEdited(true); setTerm(e.target.value.replace(/\D/g, "")); }} />
                      </label>
                      <div className="rounded-[var(--radius-input)] border border-border bg-surface-muted/40 px-3 py-2 text-sm">
                        <p className="text-xs text-muted-foreground">{t("columns.total")}</p>
                        <p className="text-base font-semibold tabular-nums"><Money value={String(Math.round(totalNow))} /></p>
                      </div>
                    </div>
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <WarningCircle /> {t("vendorPage.privacy")}
                  </p>
                  <Button
                    disabled={!valid || submit.isPending}
                    onClick={() =>
                      submit.mutate({
                        token: token!,
                        body: {
                          vendorName: vendorName.trim(),
                          fileName: file!.name,
                          fileSize: file!.size,
                          fileType: file!.type || "application/pdf",
                          fileDataUrl,
                          total: String(Math.round(totalNow)),
                          leadTimeDays: Number(leadTime || 0),
                          paymentTermDays: Number(term || 0),
                          items: parsed!.items.map((i) => ({ partCode: i.partCode, unitPrice: prices[i.partCode] ?? i.unitPrice })),
                          vendorCorrected: edited,
                        },
                      })
                    }
                  >
                    {t("vendorPage.submit")}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">{t("vendorPage.resendHint")}</p>
              </section>
            )}

            {data.submittedVendors.length ? (
              <section className="rounded-[var(--radius-card)] border border-border bg-surface p-4 text-sm">
                <p className="font-medium">{t("vendorPage.submitted")}</p>
                <p className="mt-1 text-muted-foreground">{data.submittedVendors.join(" · ")}</p>
              </section>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
