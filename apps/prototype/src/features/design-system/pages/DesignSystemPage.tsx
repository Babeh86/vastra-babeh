/**
 * @floorplan P-01
 * @reference /design/floorplans/overview
 *
 * Galeri komponen: setiap komponen yang tersedia, dengan data contoh, di satu
 * halaman. Rujukan cepat saat membangun modul — dan bisa ditunjukkan ke klien
 * sebagai "katalog UI". Tambahkan komponen baru di sini begitu ia masuk paket.
 */
import { useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useForm } from "react-hook-form";
import {
  Bank,
  Check,
  ClipboardText,
  Coins,
  Cube,
  FileText,
  Minus,
  Package,
  Receipt,
  ShoppingCart,
  Star,
  Truck,
  UsersThree,
  Warning,
  X,
} from "@phosphor-icons/react";
import {
  ActivityTrail,
  Bubble,
  BubbleContent,
  Button,
  CameraCapture,
  Card,
  CurrencyField,
  DateTile,
  FormBuilder,
  FormPreview,
  Gauge,
  MatrixGrid,
  Message,
  MessageAvatar,
  MessageContent,
  MessageHeader,
  MessageScroller,
  Money,
  MonthPicker,
  newBuilderField,
  RichTextEditor,
  SelectField,
  Sparkline,
  StatCard,
  StatusBadge,
  TargetChart,
  TextField,
  TotalsPanel,
  TreeChart,
  WorkflowStepper,
  type BuilderField,
  type MatrixColumn,
  type MatrixRow,
  type TreeChartNode,
} from "@ozwals/ui";
import { EmptyState, LaunchpadShortcuts, MessageStrip, type LaunchpadTile } from "@ozwals/platform-ui";
import { Link } from "react-router-dom";
import { ExpiryBadge, Fishbone, MachineStatusTile, MeasurementInput, OeeBreakdown, ProductLabel, RoutingFlow } from "@ozwals/ui";
import { decimal } from "@ozwals/types";

const SECTIONS = [
  { id: "dasar" },
  { id: "angka" },
  { id: "form" },
  { id: "dokumen" },
  { id: "grafik" },
  { id: "struktur" },
  { id: "builder" },
  { id: "chat" },
  { id: "media" },
  { id: "launchpad" },
  { id: "manufaktur" },
];

function Section({ id, title, description, children }: { id: string; title: string; description?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 space-y-4">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

function Demo({ name, children, className }: { name: string; children: ReactNode; className?: string }) {
  return (
    <Card className={className ?? "space-y-3 p-4"}>
      <p className="font-mono text-xs text-muted-foreground">{name}</p>
      {children}
    </Card>
  );
}

// ── Data contoh ────────────────────────────────────────────────────────────

type Unit = { name: string; type: string; head?: string; count: number };
const ORG: TreeChartNode<Unit>[] = [
  {
    id: "dir",
    name: "Direksi",
    type: "Direktorat",
    head: "Rina Hartono",
    count: 4,
    children: [
      {
        id: "ops",
        name: "Operasional",
        type: "Divisi",
        head: "Agus Salim",
        count: 42,
        children: [
          { id: "gdg", name: "Gudang", type: "Departemen", head: "Dewi Lestari", count: 18 },
          { id: "log", name: "Logistik", type: "Departemen", count: 12 },
        ],
      },
      { id: "fin", name: "Keuangan", type: "Divisi", head: "Budi Santoso", count: 9 },
      { id: "sal", name: "Penjualan", type: "Divisi", head: "Sari Wulandari", count: 15 },
    ],
  },
];

const DAYS: MatrixColumn[] = Array.from({ length: 14 }, (_, i) => {
  const d = new Date(2026, 9, i + 1);
  const weekend = d.getDay() === 0 || d.getDay() === 6;
  return {
    key: d.toISOString().slice(0, 10),
    caption: d.toLocaleDateString("id-ID", { weekday: "short" }),
    label: d.getDate(),
    tone: weekend ? "muted" : "default",
  };
});
const PEOPLE: MatrixRow[] = [
  { key: "1", label: "Andi Pratama", sublabel: "EMP-001" },
  { key: "2", label: "Bunga Citra", sublabel: "EMP-002" },
  { key: "3", label: "Candra Wijaya", sublabel: "EMP-003" },
];

const TILES: LaunchpadTile[] = [
  { key: "so", to: "/customers", label: "gallery:tiles.so", icon: ShoppingCart, count: 3 },
  { key: "po", to: "/customers", label: "gallery:tiles.po", icon: Receipt },
  { key: "inv", to: "/customers", label: "gallery:tiles.inv", icon: Cube },
  { key: "dlv", to: "/customers", label: "gallery:tiles.dlv", icon: Truck },
  { key: "fin", to: "/customers", label: "gallery:tiles.fin", icon: Bank },
  { key: "cus", to: "/customers", label: "gallery:tiles.cus", icon: UsersThree },
  { key: "doc", to: "/customers", label: "gallery:tiles.doc", icon: FileText },
  { key: "aud", to: "/customers", label: "gallery:tiles.aud", icon: ClipboardText },
  { key: "pay", to: "/customers", label: "gallery:tiles.pay", icon: Coins },
  { key: "pkg", to: "/customers", label: "gallery:tiles.pkg", icon: Package },
];

export function DesignSystemPage() {
  const { t } = useTranslation("gallery");
  const form = useForm({ defaultValues: { name: "PT Maju Jaya", amount: "12500000", status: "aktif" } });
  const [month, setMonth] = useState("2026-10");
  const [html, setHtml] = useState("<p>Halo, ini <strong>rich text</strong>.</p>");
  const [fields, setFields] = useState<BuilderField[]>(() => [
    { ...newBuilderField("short_text"), label: "Nama lengkap", required: true },
    { ...newBuilderField("single_select"), label: "Cabang", options: ["Jakarta", "Surabaya", "Medan"] },
    { ...newBuilderField("rating"), label: "Kepuasan layanan" },
  ]);
  const [messages, setMessages] = useState([
    { id: 1, me: false, who: "Dewi (Gudang)", text: "Barang PO-0012 sudah tiba, 2 karton rusak." },
    { id: 2, me: true, who: "Saya", text: "Oke, tolong foto dan buat retur ya." },
  ]);
  const [draft, setDraft] = useState("");
  const [camera, setCamera] = useState<"off" | "on" | string>("off");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [measure, setMeasure] = useState("45.6");
  const tiles = useMemo(() => TILES.map((tile) => ({ ...tile, label: t(tile.label) })), [t]);

  const attendance = useMemo(() => {
    const kinds = ["success", "success", "success", "warning", "danger"] as const;
    return (r: MatrixRow, c: MatrixColumn) => {
      if (c.tone === "muted") return { content: <Minus />, tone: "muted" as const, label: "Libur" };
      const k = kinds[(Number(r.key) * 7 + Number(String(c.label))) % kinds.length]!;
      const icon = k === "success" ? <Check /> : k === "warning" ? <Warning /> : <X />;
      return { content: icon, tone: k, label: `${String(r.label)}: ${k === "success" ? "Hadir" : k === "warning" ? "Terlambat" : "Absen"}` };
    };
  }, []);

  return (
    <div className="grid gap-8 lg:grid-cols-[11rem_1fr]">
      <nav className="sticky top-20 hidden h-fit space-y-1 lg:block">
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">{t("nav")}</p>
        {SECTIONS.map((s) => (
          <a key={s.id} href={`#${s.id}`} className="block rounded px-2 py-1 text-sm text-muted-foreground hover:bg-interactive-hover hover:text-foreground">
            {t(`sections.${s.id}`)}
          </a>
        ))}
      </nav>

      <div className="min-w-0 space-y-12">
        <div>
          <h1 className="text-2xl font-semibold">{t("title")}</h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>

        <Section id="dasar" title={t("sections.dasar")}>
          <Demo name="Button">
            <div className="flex flex-wrap gap-2">
              {/* Variant names are API identifiers, shown as-is. */}
              {(["default", "secondary", "outline", "ghost", "subtle"] as const).map((v) => (
                <Button key={v} variant={v}>
                  {v}
                </Button>
              ))}
              <Button disabled>{"disabled"}</Button>
            </div>
          </Demo>
          <Demo name="MessageStrip · EmptyState">
            <MessageStrip tone="info">{t("samples.info")}</MessageStrip>
            <MessageStrip tone="warning">{t("samples.warning")}</MessageStrip>
            <MessageStrip tone="danger">{t("samples.danger")}</MessageStrip>
            <EmptyState title={t("samples.emptyTitle")} description={t("samples.emptyDesc")} />
          </Demo>
        </Section>

        <Section id="angka" title={t("sections.angka")} description={t("desc.angka")}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label={t("kpi.sales")} value={<Money value={decimal("1250000000")} align="start" />} icon={ShoppingCart} />
            <StatCard label={t("kpi.openOrders")} value="38" icon={Receipt} tone="info" />
            <StatCard label={t("kpi.due")} value="5" icon={Warning} tone="warning" />
            <StatCard label={t("kpi.rating")} value="4,8" icon={Star} tone="success" />
          </div>
          <Demo name="StatusBadge · Money · Sparkline · DateTile">
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge label="Draft" tone="neutral" />
              <StatusBadge label="Dikonfirmasi" tone="info" />
              <StatusBadge label="Lunas" tone="success" />
              <StatusBadge label="Tertunda" tone="warning" />
              <StatusBadge label="Dibatalkan" tone="danger" />
              <Money value={decimal("-250000.5")} />
              <Sparkline values={[3, 5, 4, 8, 6, 9, 12]} label="Tren 7 hari" tone="success" />
              <DateTile date="2026-10-17" />
            </div>
          </Demo>
        </Section>

        <Section id="form" title={t("sections.form")} description={t("desc.form")}>
          <Demo name="TextField · CurrencyField · SelectField · MonthPicker">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField control={form.control} name="name" label="Nama" />
              <CurrencyField control={form.control} name="amount" label="Nilai" currency="IDR" />
              <SelectField
                control={form.control}
                name="status"
                label="Status"
                options={[
                  { value: "aktif", label: "Aktif" },
                  { value: "nonaktif", label: "Nonaktif" },
                ]}
              />
              <div className="space-y-1">
                <p className="text-sm font-medium">{t("samples.period")}</p>
                <MonthPicker value={month} onChange={setMonth} />
              </div>
            </div>
          </Demo>
          <Demo name="RichTextEditor">
            <RichTextEditor value={html} onChange={setHtml} />
          </Demo>
        </Section>

        <Section id="dokumen" title={t("sections.dokumen")} description={t("desc.dokumen")}>
          <Demo name="WorkflowStepper">
            <WorkflowStepper
              stages={[
                { id: "q", label: t("doc.quotation"), state: "done", at: "1 Okt" },
                { id: "so", label: t("doc.order"), state: "done", at: "3 Okt" },
                { id: "do", label: t("doc.delivery"), state: "current" },
                { id: "inv", label: t("doc.invoice"), state: "pending" },
                { id: "pay", label: t("doc.payment"), state: "pending" },
              ]}
            />
          </Demo>
          <div className="grid gap-4 lg:grid-cols-2">
            <Demo name="ActivityTrail">
              <ActivityTrail
                emptyLabel="Belum ada aktivitas"
                entries={[
                  { id: "1", day: "3 Okt 2026", time: "09.12", actor: "Sari", actorRole: "Sales", summary: "Mengonfirmasi pesanan SO-0042" },
                  { id: "2", day: "3 Okt 2026", time: "14.40", actor: "Dewi", actorRole: "Gudang", summary: "Menyiapkan 12 item" },
                  { id: "3", day: "4 Okt 2026", time: "08.05", actor: "Agus", summary: "Membuat surat jalan DO-0101" },
                ]}
              />
            </Demo>
            <Demo name="TotalsPanel">
              <TotalsPanel
                currency="IDR"
                width="fill"
                rows={[
                  { id: "sub", label: t("doc.subtotal"), value: decimal("12500000") },
                  { id: "disc", label: t("doc.discount"), value: decimal("500000"), negative: true },
                  { id: "tax", label: t("doc.vat"), value: decimal("1320000") },
                  { id: "total", label: t("doc.total"), value: decimal("13320000"), emphasis: true, divider: true },
                ]}
              />
            </Demo>
          </div>
        </Section>

        <Section id="grafik" title={t("sections.grafik")}>
          <div className="grid gap-4 lg:grid-cols-2">
            <Gauge
              title={t("gauge.title")}
              subtitle={t("gauge.subtitle")}
              value={68}
              valueCaption={t("gauge.of100")}
              segments={[
                { id: "done", label: t("gauge.achieved"), value: 68 },
                { id: "pending", label: t("gauge.pending"), value: 12 },
              ]}
            />
            <Demo name="TargetChart">
              <p className="text-sm font-medium">{t("samples.unitSales")}</p>
              <TargetChart
                id="units"
                target={1200}
                unit="unit"
                className="mt-3 aspect-auto h-48 w-full"
                points={[
                  { label: "Mei", value: 640 },
                  { label: "Jun", value: 720 },
                  { label: "Jul", value: 810 },
                  { label: "Agu", value: 905 },
                  { label: "Sep", value: 1010 },
                  { label: "Okt", value: 1130 },
                ]}
              />
            </Demo>
          </div>
        </Section>

        <Section id="struktur" title={t("sections.struktur")}>
          <Demo name="TreeChart">
            <TreeChart
              roots={ORG}
              renderNode={(u) => (
                <>
                  <StatusBadge label={u.type} tone="info" quiet />
                  <h3 className="mt-2 text-sm font-semibold">{u.name}</h3>
                  <p className="text-xs text-muted-foreground">{t("samples.people", { count: u.count })}</p>
                  <p className="mt-2 border-t border-border pt-2 text-xs">
                    {u.head ?? <span className="text-warning">{t("samples.vacantHead")}</span>}
                  </p>
                </>
              )}
            />
          </Demo>
          <Demo name="MatrixGrid">
            <MatrixGrid rows={PEOPLE} columns={DAYS} rowHeader="Karyawan" cell={attendance} total={() => 10} onCellClick={() => undefined} />
          </Demo>
        </Section>

        <Section id="builder" title={t("sections.builder")} description={t("desc.builder")}>
          <div className="grid gap-4 lg:grid-cols-2">
            <Demo name="FormBuilder">
              <FormBuilder fields={fields} onChange={setFields} />
            </Demo>
            <Demo name="FormPreview">
              <FormPreview fields={fields} />
            </Demo>
          </div>
        </Section>

        <Section id="chat" title={t("sections.chat")} description={t("desc.chat")}>
          <Demo name="MessageScroller · Message · Bubble" className="space-y-3 p-4">
            <MessageScroller className="h-72 rounded-[var(--radius-card)] border border-border bg-surface-muted">
              {messages.map((m) => (
                <Message key={m.id} align={m.me ? "end" : "start"}>
                  <MessageAvatar className="size-8 text-xs font-semibold">{m.who.slice(0, 1)}</MessageAvatar>
                  <MessageContent>
                    <MessageHeader>{m.who}</MessageHeader>
                    <Bubble variant={m.me ? "default" : "outline"} align={m.me ? "end" : "start"}>
                      <BubbleContent>{m.text}</BubbleContent>
                    </Bubble>
                  </MessageContent>
                </Message>
              ))}
            </MessageScroller>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!draft.trim()) return;
                setMessages((ms) => [...ms, { id: ms.length + 1, me: true, who: "Saya", text: draft.trim() }]);
                setDraft("");
              }}
            >
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={t("chat.placeholder")}
                className="h-[var(--control-h)] flex-1 rounded-[var(--radius-input)] border border-border bg-surface px-3 text-sm outline-none focus:border-primary"
              />
              <Button type="submit">{t("chat.send")}</Button>
            </form>
          </Demo>
        </Section>

        <Section id="media" title={t("sections.media")} description={t("desc.media")}>
          <Demo name="CameraCapture" className="max-w-sm space-y-3 p-4">
            {camera === "off" ? (
              <Button variant="outline" onClick={() => setCamera("on")}>
                {t("camera.open")}
              </Button>
            ) : camera === "on" ? (
              <CameraCapture
                onCapture={(_, url) => setCamera(url)}
                onError={(msg) => {
                  setCameraError(msg);
                  setCamera("off");
                }}
              />
            ) : (
              <div className="space-y-2">
                <img src={camera} alt={t("camera.result")} className="rounded-[var(--radius-card)]" />
                <Button variant="outline" onClick={() => setCamera("on")}>
                  {t("camera.retry")}
                </Button>
              </div>
            )}
            {cameraError ? <MessageStrip tone="warning">{cameraError}</MessageStrip> : null}
          </Demo>
        </Section>

        <Section id="launchpad" title={t("sections.launchpad")} description={t("desc.launchpad")}>
          <LaunchpadShortcuts shortcuts={tiles.slice(0, 7)} allTiles={tiles} />
        </Section>

        <Section
          id="manufaktur"
          title={t("sections.manufaktur")}
          description={t("desc.manufaktur")}
        >
          <div className="flex flex-wrap gap-2 text-sm">
            {(["work-orders", "terminal", "shop-floor", "andon", "quality", "batches"] as const).map((k) => [`/manufacturing/${k}`, t(`mfgLinks.${k}`)]).map(([to, label]) => (
              <Link key={to} to={to} className="rounded-[var(--radius-button)] border border-border bg-surface px-3 py-1.5 hover:border-primary/40 hover:text-primary">
                {label}
              </Link>
            ))}
          </div>
          <Demo name="Fishbone (Ishikawa)">
            <Fishbone
              effect={t("samples.fishEffect")}
              categories={[
                { id: "machine", causes: [{ id: "a", label: t("samples.fishCause1"), count: 7, root: true }] },
                { id: "material", causes: [{ id: "b", label: t("samples.fishCause2"), count: 3 }] },
                { id: "method", causes: [{ id: "c", label: t("samples.fishCause3") }] },
                { id: "man", causes: [{ id: "d", label: t("samples.fishCause4") }] },
              ]}
            />
          </Demo>
          <Demo name="RoutingFlow">
            <RoutingFlow
              target={4}
              operations={[
                { id: "a", seq: "10", name: "Cutting", workCenter: "LC-01", status: "done", qtyIn: 4, qtyGood: 4, qtyReject: 0 },
                { id: "b", seq: "20", name: "Welding", workCenter: "WS-01", status: "running", qtyIn: 4, qtyGood: 2, qtyReject: 1 },
                { id: "c", seq: "30", name: "Painting", workCenter: "PT-01", status: "pending", qtyIn: 0, qtyGood: 0, qtyReject: 0 },
              ]}
            />
          </Demo>
          <div className="grid gap-4 lg:grid-cols-3">
            <MachineStatusTile machine={{ id: "m1", code: "CNC-01", name: "CNC Milling", state: "down", since: new Date(Date.now() - 47 * 60000).toISOString(), reason: "Spindle overheat", output: 6, target: 14, oee: 41 }} />
            <MachineStatusTile machine={{ id: "m2", code: "WS-01", name: "Welding Robot", state: "running", since: new Date(Date.now() - 130 * 60000).toISOString(), workOrder: "WO-2610-001", output: 4, target: 5, oee: 88 }} />
            <OeeBreakdown availability={0.87} performance={0.91} quality={0.97} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Demo name="MeasurementInput · ExpiryBadge">
              <MeasurementInput label="Torsi baut" spec={{ nominal: 45, lsl: 42, usl: 48, unit: "Nm" }} value={measure} onChange={setMeasure} />
              <div className="flex flex-wrap gap-2">
                <ExpiryBadge expiresAt={new Date(Date.now() - 4 * 86400000).toISOString()} />
                <ExpiryBadge expiresAt={new Date(Date.now() + 12 * 86400000).toISOString()} />
                <ExpiryBadge expiresAt={new Date(Date.now() + 200 * 86400000).toISOString()} />
              </div>
            </Demo>
            <Demo name="ProductLabel (Barcode + QR)">
              <ProductLabel
                title="Belt Conveyor 600 mm"
                code="BC600-2610-0071"
                fields={[
                  { label: "Kode", value: "BC-600" },
                  { label: "WO", value: "WO-2610-001" },
                ]}
              />
            </Demo>
          </div>
        </Section>
      </div>
    </div>
  );
}
