/**
 * Backend palsu modul Manufaktur — PT contoh pembuat conveyor (fabrication +
 * assembly). Aturan produksi ditegakkan di sini, bukan di UI:
 * - status WO hanya maju satu tahap (planned → released → kitting → in_progress → qc → done)
 * - produksi tidak bisa mulai sebelum kitting lengkap (409 kit_incomplete)
 * - laporan operasi tidak boleh melebihi qty masuk; reject wajib beralasan (422)
 */
import { conflict, createCollection, http, invalid, notFound, ok, readListQuery, requireAuth, say, type Say } from "@ozwals/mock-server";
import type { BomNode, InstructionStep, KitLine, Machine, RoutingOperation } from "@ozwals/ui";
import type { BatchSummary, Inspection, QualitySummary, ShopFloorSummary, WoStatus, WorkOrder } from "@/features/manufacturing/mfg.api";

const ORDER: WoStatus[] = ["planned", "released", "kitting", "in_progress", "qc", "done"];
const minsAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
const daysFromNow = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);

// ── Master data ─────────────────────────────────────────────────────────────

const WC = {
  cut: "Laser Cutting LC-01",
  bend: "Press Brake PB-01",
  weld: "Welding WS-01",
  cnc: "CNC Machining CNC-01",
  paint: "Paint Booth PT-01",
  asm: "Assembly Line AL-01",
  pack: "Testing & Packing PK-01",
};

function bomBC600(): BomNode {
  return {
    id: "bc600",
    code: "BC-600",
    name: "Belt Conveyor 600 mm",
    qtyPer: 1,
    uom: "unit",
    source: "make",
    children: [
      {
        id: "fr",
        code: "FR-BC600",
        name: "Frame conveyor (fabrikasi)",
        qtyPer: 1,
        uom: "unit",
        source: "make",
        available: 1,
        children: [
          { id: "plt", code: "PLT-SS400-4", name: "Plat SS400 t=4mm 4x8 ft", qtyPer: 2, uom: "lbr", source: "buy", available: 14 },
          { id: "hol", code: "HOL-40X40", name: "Pipa hollow 40x40x2", qtyPer: 6, uom: "btg", source: "buy", available: 20 },
          { id: "elk", code: "ELK-E6013", name: "Elektroda las E6013", qtyPer: 1.5, uom: "kg", source: "buy", available: 9 },
          { id: "cat", code: "CAT-EPX-GRY", name: "Cat epoxy abu-abu", qtyPer: 2, uom: "ltr", source: "buy", available: 6 },
        ],
      },
      {
        id: "rol",
        code: "RL-DRV-89",
        name: "Roller penggerak Ø89",
        qtyPer: 2,
        uom: "pcs",
        source: "make",
        available: 3,
        children: [
          { id: "sft", code: "SFT-S45C-25", name: "Shaft S45C Ø25", qtyPer: 1, uom: "pcs", source: "buy", available: 10 },
          { id: "brg", code: "BRG-UCP205", name: "Bearing UCP205", qtyPer: 2, uom: "pcs", source: "buy", available: 5 },
        ],
      },
      { id: "mtr", code: "MTR-15KW", name: "Motor 1.5 kW 4P", qtyPer: 1, uom: "unit", source: "buy", available: 2 },
      { id: "gbx", code: "GBX-WR50", name: "Gearbox worm 1:30", qtyPer: 1, uom: "unit", source: "buy", available: 0 },
      { id: "blt", code: "BLT-PVC-600", name: "Belt PVC 600 mm", qtyPer: 5.2, uom: "m", source: "buy", available: 40 },
      { id: "pnl", code: "PNL-VFD-15", name: "Panel listrik + inverter", qtyPer: 1, uom: "set", source: "buy", available: 4 },
      { id: "bts", code: "BTS-M12", name: "Set baut M12", qtyPer: 1, uom: "set", source: "buy", available: 25 },
    ],
  };
}

function kitFrom(bom: BomNode, qty: number, pickedRatio: number): KitLine[] {
  const leaves: KitLine[] = [];
  const walk = (n: BomNode, need: number) => {
    if (n.source === "buy") {
      const required = Math.ceil(need);
      leaves.push({ id: n.id, code: n.code, name: n.name, required, picked: Math.round(required * pickedRatio), uom: n.uom, location: `A-${(leaves.length % 6) + 1}-0${(leaves.length % 3) + 1}` });
      return;
    }
    n.children?.forEach((c) => walk(c, need * c.qtyPer));
  };
  bom.children?.forEach((c) => walk(c, qty * c.qtyPer));
  return leaves;
}

const INSTRUCTIONS: InstructionStep[] = [
  {
    id: "s1",
    title: "Pasang motor & gearbox",
    body: "Pasang gearbox ke dudukan frame sisi penggerak, lalu kopel motor ke gearbox. Kencangkan 4 baut M12 secara silang.",
    image: "/demo/wi-motor.svg",
    caution: "Pastikan panel dalam kondisi OFF dan diberi tag LOTO sebelum memasang motor.",
    checks: [
      { id: "s1-scan", kind: "scan", label: "Scan motor yang dipasang", expected: "MTR-15KW" },
      { id: "s1-torque", kind: "measure", label: "Torsi baut dudukan", spec: { nominal: 45, lsl: 42, usl: 48, unit: "Nm" } },
    ],
  },
  {
    id: "s2",
    title: "Pasang roller penggerak",
    body: "Pasang roller penggerak dan roller ekor pada bearing UCP205. Cek kelurusan roller terhadap frame.",
    image: "/demo/wi-roller.svg",
    checks: [
      { id: "s2-align", kind: "measure", label: "Kelurusan roller (deviasi)", spec: { nominal: 0, lsl: 0, usl: 0.5, unit: "mm" } },
      { id: "s2-ok", kind: "confirm", label: "Bearing sudah diberi grease" },
    ],
  },
  {
    id: "s3",
    title: "Pasang belt & atur tension",
    body: "Pasang belt PVC 600 mm, sambung, lalu atur take-up hingga lendutan belt sesuai standar.",
    image: "/demo/wi-belt.svg",
    checks: [{ id: "s3-tension", kind: "measure", label: "Lendutan belt di tengah", spec: { nominal: 10, lsl: 8, usl: 12, unit: "mm" } }],
  },
  {
    id: "s4",
    title: "Wiring panel & uji jalan",
    body: "Hubungkan motor ke panel inverter, uji jalan 15 menit tanpa beban. Catat arus motor.",
    image: "/demo/wi-panel.svg",
    caution: "Uji jalan hanya oleh teknisi yang memiliki sertifikat kelistrikan.",
    checks: [
      { id: "s4-amp", kind: "measure", label: "Arus motor tanpa beban", spec: { nominal: 2.4, lsl: 1.8, usl: 3.2, unit: "A" } },
      { id: "s4-photo", kind: "photo", label: "Foto unit saat uji jalan" },
    ],
  },
];

function routing(type: "fabrication" | "assembly"): { seq: string; name: string; workCenter: string; std: number }[] {
  const fab = [
    { seq: "10", name: "Cutting plat", workCenter: WC.cut, std: 35 },
    { seq: "20", name: "Bending", workCenter: WC.bend, std: 40 },
    { seq: "30", name: "Welding frame", workCenter: WC.weld, std: 90 },
    { seq: "40", name: "Machining dudukan", workCenter: WC.cnc, std: 45 },
    { seq: "50", name: "Painting", workCenter: WC.paint, std: 60 },
  ];
  if (type === "fabrication") return fab;
  return [...fab.slice(0, 3), fab[4]!, { seq: "60", name: "Assembly", workCenter: WC.asm, std: 120 }, { seq: "70", name: "Testing & packing", workCenter: WC.pack, std: 30 }];
}

/** Builds operations consistent with how far the order has progressed: each operation receives the previous one's good qty. */
function operations(type: "fabrication" | "assembly", qty: number, progress: number): RoutingOperation[] {
  const steps = routing(type);
  const doneOps = Math.floor(progress * steps.length);
  const operators = ["Budi", "Rahmat", "Joko", "Sinta", "Dedi", "Wawan", "Agus"];
  let carried = qty;
  return steps.map((s, i) => {
    const done = i < doneOps;
    const current = i === doneOps && progress > 0 && progress < 1;
    const qtyIn = i <= doneOps ? carried : 0;
    // One weld reject on larger orders, so the routing shows where units are lost.
    const reject = done && i === 2 && qtyIn > 1 ? 1 : 0;
    const good = done ? qtyIn - reject : current ? Math.floor(qtyIn / 2) : 0;
    if (done) carried = good;
    return {
      id: `op${s.seq}`,
      seq: s.seq,
      name: s.name,
      workCenter: s.workCenter,
      status: done ? "done" : current ? "running" : i === doneOps ? "ready" : "pending",
      qtyIn,
      qtyGood: good,
      qtyReject: reject,
      stdMinutes: s.std * qty,
      actualMinutes: done ? Math.round(s.std * qty * (0.9 + (i % 3) * 0.1)) : current ? Math.round(s.std * qty * 0.4) : 0,
      operator: done || current ? operators[i % operators.length] : undefined,
    };
  });
}

type Spec = { number: string; type: "fabrication" | "assembly"; qty: number; status: WoStatus; progress: number; priority: "normal" | "tinggi" | "urgent"; due: number; customer?: string; so?: string; product?: [string, string] };

const SPECS: Spec[] = [
  { number: "WO-2610-001", type: "assembly", qty: 2, status: "in_progress", progress: 0.5, priority: "urgent", due: 3, customer: "PT Semen Nusantara", so: "SO-0418" },
  { number: "WO-2610-002", type: "assembly", qty: 3, status: "kitting", progress: 0, priority: "tinggi", due: 7, customer: "PT Pakan Ternak Jaya", so: "SO-0421" },
  { number: "WO-2610-003", type: "fabrication", qty: 4, status: "in_progress", progress: 0.4, priority: "normal", due: 5, product: ["FR-BC600", "Frame conveyor BC-600"] },
  { number: "WO-2610-004", type: "assembly", qty: 1, status: "qc", progress: 1, priority: "tinggi", due: 1, customer: "CV Logistik Prima", so: "SO-0409" },
  { number: "WO-2610-005", type: "assembly", qty: 2, status: "released", progress: 0, priority: "normal", due: 10, customer: "PT Agro Sawit Lestari", so: "SO-0425" },
  { number: "WO-2610-006", type: "fabrication", qty: 6, status: "planned", progress: 0, priority: "normal", due: 14, product: ["RL-DRV-89", "Roller penggerak Ø89"] },
  { number: "WO-2610-007", type: "assembly", qty: 1, status: "done", progress: 1, priority: "normal", due: -2, customer: "PT Tambang Batu Bara", so: "SO-0397" },
  { number: "WO-2610-008", type: "assembly", qty: 2, status: "planned", progress: 0, priority: "tinggi", due: 12, customer: "PT Pupuk Makmur", so: "SO-0430" },
  { number: "WO-2610-009", type: "fabrication", qty: 3, status: "done", progress: 1, priority: "normal", due: -1, product: ["FR-BC600", "Frame conveyor BC-600"] },
];

function seedWorkOrders(): WorkOrder[] {
  return SPECS.map((s, i) => {
    const bom = bomBC600();
    const [code, name] = s.product ?? ["BC-600", "Belt Conveyor 600 mm"];
    const ops = operations(s.type, s.qty, s.progress);
    const pickedRatio = ORDER.indexOf(s.status) >= ORDER.indexOf("in_progress") ? 1 : s.status === "kitting" ? 0.4 : 0;
    const last = ops[ops.length - 1]!;
    return {
      id: `wo-${i + 1}`,
      number: s.number,
      productCode: code,
      productName: name,
      type: s.type,
      qty: s.qty,
      qtyDone: last.qtyGood,
      uom: "unit",
      status: s.status,
      priority: s.priority,
      dueDate: daysFromNow(s.due),
      customer: s.customer,
      salesOrder: s.so,
      operations: ops,
      bom: s.type === "assembly" ? bom : bom.children![0]!,
      kit: kitFrom(s.type === "assembly" ? bom : { ...bom, children: [bom.children![0]!] }, s.qty, pickedRatio),
      drawings: [
        { rev: "A", url: "/demo/frame-bc600-revA.svg", date: "12 Agu 2026", note: "Rilis awal" },
        { rev: "B", url: "/demo/frame-bc600-revB.svg", date: "28 Sep 2026", note: "ECN-0042: panjang frame 2450 mm, tambah cross member", released: true },
      ],
      instructions: s.type === "assembly" ? INSTRUCTIONS : [],
      asBuilt:
        s.status === "done" || s.status === "qc"
          ? Array.from({ length: s.qty }, (_, n) => ({ serial: `BC600-2610-${String(i * 10 + n + 1).padStart(4, "0")}`, builtAt: minsAgo(300 + n * 60), by: "Wawan", checks: { "Torsi (Nm)": "45.2", "Lendutan (mm)": "9.8", "Arus (A)": "2.3" } }))
          : [],
      timers: Object.fromEntries(
        ops.map((o) => [o.id, { state: o.status === "running" ? "running" : o.status === "done" ? "done" : "idle", startedAt: o.status === "running" ? minsAgo(42) : undefined, accumulatedSeconds: (o.actualMinutes ?? 0) * 60 }]),
      ) as WorkOrder["timers"],
    };
  });
}

const workOrders = createCollection<WorkOrder>("mfg-work-orders", seedWorkOrders, { searchFields: ["number", "productName", "customer", "salesOrder"] });
const inspections = createCollection<Inspection>("mfg-inspections", () => []);

const SUMMARY_KEYS = ["id", "number", "productCode", "productName", "type", "qty", "qtyDone", "uom", "status", "priority", "dueDate", "customer", "salesOrder"] as const;
const summary = (wo: WorkOrder) => Object.fromEntries(SUMMARY_KEYS.map((k) => [k, wo[k]]));

// ── Machines & shop floor ──────────────────────────────────────────────────

function machines(): Machine[] {
  const wos = workOrders.all().filter((w) => w.status === "in_progress");
  const wo = (i: number) => wos[i % Math.max(1, wos.length)];
  return [
    { id: "lc01", code: "LC-01", name: "Laser Cutting 3kW", workCenter: "Cutting", state: "running", since: minsAgo(74), workOrder: wo(1)?.number, product: wo(1)?.productName, oee: 82, output: 18, target: 22 },
    { id: "pb01", code: "PB-01", name: "Press Brake 100T", workCenter: "Bending", state: "setup", since: minsAgo(18), reason: "Ganti die V16", oee: 71, output: 9, target: 16 },
    { id: "ws01", code: "WS-01", name: "Welding Robot 1", workCenter: "Welding", state: "running", since: minsAgo(130), workOrder: wo(0)?.number, product: wo(0)?.productName, oee: 88, output: 4, target: 5 },
    { id: "ws02", code: "WS-02", name: "Welding Manual 2", workCenter: "Welding", state: "idle", since: minsAgo(25), reason: "Menunggu material", oee: 64, output: 2, target: 4 },
    { id: "cnc01", code: "CNC-01", name: "CNC Milling VMC-850", workCenter: "Machining", state: "down", since: minsAgo(47), reason: "Spindle overheat", oee: 41, output: 6, target: 14 },
    { id: "pt01", code: "PT-01", name: "Paint Booth", workCenter: "Finishing", state: "running", since: minsAgo(55), workOrder: wo(1)?.number, oee: 79, output: 3, target: 4 },
    { id: "al01", code: "AL-01", name: "Assembly Line 1", workCenter: "Assembly", state: "running", since: minsAgo(210), workOrder: wo(0)?.number, product: "Belt Conveyor 600 mm", oee: 84, output: 1, target: 2 },
    { id: "pk01", code: "PK-01", name: "Testing & Packing", workCenter: "Packing", state: "maintenance", since: minsAgo(90), reason: "Preventive bulanan", oee: 0, output: 0, target: 2 },
  ];
}

function shopfloor(s: Say): ShopFloorSummary {
  const from = new Date();
  from.setHours(7, 0, 0, 0);
  if (from.getTime() > Date.now()) from.setDate(from.getDate() - 1);
  const to = new Date(from.getTime() + 8 * 3600_000);
  const at = (h: number) => new Date(from.getTime() + h * 3600_000).toISOString();
  type S = "running" | "idle" | "setup" | "down" | "maintenance";
  const row = (id: string, label: string, segs: [S, number, number, string?][]) => ({
    id,
    label,
    segments: segs.map(([state, a, b, reason]) => ({ state, start: at(a), end: at(b), reason })),
  });
  return {
    shiftFrom: from.toISOString(),
    shiftTo: to.toISOString(),
    oee: {
      availability: 0.87,
      performance: 0.91,
      quality: 0.97,
      losses: {
        availability: s("Breakdown CNC-01 47m, setup PB-01 35m", "CNC-01 breakdown 47m, PB-01 setup 35m"),
        performance: s("Kecepatan las manual di bawah standar", "Manual welding below standard speed"),
        quality: s("3 unit reject (porositas las, dimensi)", "3 units rejected (weld porosity, dimension)"),
      },
    },
    timeline: [
      row("lc01", "LC-01 Laser", [["setup", 0, 0.4], ["running", 0.4, 3.2], ["idle", 3.2, 3.6, "Istirahat"], ["running", 3.6, 8]]),
      row("pb01", "PB-01 Press brake", [["running", 0, 2.5], ["setup", 2.5, 3.1, "Ganti die"], ["running", 3.1, 6.6], ["setup", 6.6, 8, "Ganti die V16"]]),
      row("ws01", "WS-01 Robot las", [["running", 0, 3], ["idle", 3, 3.5, "Istirahat"], ["running", 3.5, 8]]),
      row("ws02", "WS-02 Las manual", [["running", 0, 1.5], ["idle", 1.5, 2.4, "Menunggu material"], ["running", 2.4, 7.2], ["idle", 7.2, 8, "Menunggu material"]]),
      row("cnc01", "CNC-01 Milling", [["running", 0, 4.2], ["down", 4.2, 5, "Tool patah"], ["running", 5, 7.2], ["down", 7.2, 8, "Spindle overheat"]]),
      row("pt01", "PT-01 Paint", [["setup", 0, 0.8, "Persiapan booth"], ["running", 0.8, 8]]),
      row("al01", "AL-01 Assembly", [["running", 0, 8]]),
      row("pk01", "PK-01 Packing", [["running", 0, 6.5], ["maintenance", 6.5, 8, "Preventive"]]),
    ],
    lineRate: {
      line: "Line roller RL-1",
      product: "Roller penggerak Ø89",
      taktSeconds: 600,
      hours: ["07", "08", "09", "10", "11", "13", "14", "15"].map((h, i) => ({ hour: `${h}:00`, target: 6, actual: [6, 6, 5, 7, 4, 6, 6, 5][i]! })),
    },
    capacity: [
      { workCenter: "Welding", points: ["M41", "M42", "M43", "M44", "M45", "M46"].map((w, i) => ({ label: w, load: [62, 78, 95, 104, 88, 70][i]!, capacity: 80 })) },
      { workCenter: "Assembly", points: ["M41", "M42", "M43", "M44", "M45", "M46"].map((w, i) => ({ label: w, load: [40, 55, 72, 60, 84, 50][i]!, capacity: 80 })) },
    ],
  };
}

// ── Quality ────────────────────────────────────────────────────────────────

function series(seed: number, n: number, mean: number, spread: number, outliers: number[] = []) {
  let x = seed;
  return Array.from({ length: n }, (_, i) => {
    x = (x * 9301 + 49297) % 233280;
    const v = mean + ((x / 233280) - 0.5) * spread + (outliers.includes(i) ? spread * 1.6 : 0);
    return { label: `#${i + 1}`, value: Math.round(v * 100) / 100 };
  });
}

function quality(s: Say): QualitySummary {
  return {
    characteristics: [
      { id: "len", name: "Panjang frame (mm)", spec: { nominal: 2450, lsl: 2448, usl: 2452, unit: "mm" }, points: series(7, 25, 2450.1, 1.4, [17]) },
      { id: "torque", name: "Torsi baut dudukan motor (Nm)", spec: { nominal: 45, lsl: 42, usl: 48, unit: "Nm" }, points: series(3, 25, 45.2, 2.2) },
      { id: "dft", name: "Tebal cat kering DFT (µm)", spec: { nominal: 120, lsl: 100, usl: 150, unit: "µm" }, points: series(11, 25, 122, 16, [9, 21]) },
    ],
    defects: [
      { label: "Porositas las", count: 23 },
      { label: "Dimensi di luar toleransi", count: 14 },
      { label: "Cat mengelupas", count: 9 },
      { label: "Bending retak", count: 6 },
      { label: "Baut kurang torsi", count: 4 },
      { label: "Goresan", count: 3 },
      { label: "Lain-lain", count: 2 },
    ],
    inspections: inspections.all(),
    rootCause: {
      ncr: "NCR-2610-014",
      effect: s("Porositas las pada sambungan kaki frame", "Weld porosity on frame leg joints"),
      action: s(
        "Ganti regulator & selang gas CO₂ WS-01, cek kebocoran tiap awal shift, simpan kawat las di kabinet kering.",
        "Replace WS-01 CO₂ regulator & hose, leak-check at every shift start, store welding wire in a dry cabinet.",
      ),
      categories: [
        {
          id: "machine",
          causes: [
            { id: "m1", label: s("Aliran gas pelindung tidak stabil", "Unstable shielding gas flow"), count: 11, root: true, children: [{ id: "m1a", label: s("Regulator CO₂ WS-01 bocor", "WS-01 CO₂ regulator leaking") }] },
            { id: "m2", label: s("Nozzle torch kotor (spatter)", "Dirty torch nozzle (spatter)"), count: 4 },
          ],
        },
        {
          id: "material",
          causes: [
            { id: "t1", label: s("Kawat las lembap", "Damp welding wire"), count: 5, children: [{ id: "t1a", label: s("Disimpan di area terbuka", "Stored in an open area") }] },
            { id: "t2", label: s("Permukaan plat berminyak/karat", "Oily/rusty plate surface"), count: 3 },
          ],
        },
        {
          id: "method",
          causes: [
            { id: "d1", label: s("Pembersihan sebelum las tidak di-SOP-kan", "No SOP for pre-weld cleaning") },
            { id: "d2", label: s("Parameter arus tidak sesuai WPS", "Current not per WPS") },
          ],
        },
        {
          id: "man",
          causes: [
            { id: "p1", label: s("Welder shift malam belum tersertifikasi", "Night-shift welder not certified") },
            { id: "p2", label: s("Sudut torch tidak konsisten", "Inconsistent torch angle") },
          ],
        },
        {
          id: "environment",
          causes: [{ id: "e1", label: s("Angin dari pintu bengkel terbuka", "Draft from open workshop door"), count: 2 }],
        },
        {
          id: "measurement",
          causes: [{ id: "x1", label: s("Flowmeter gas tidak terkalibrasi", "Gas flowmeter not calibrated") }],
        },
      ],
    },
    ncr: [
      { id: "n1", number: "NCR-2610-014", workOrder: "WO-2610-001", defect: "Porositas las pada sambungan kaki", qty: 1, disposition: "rework", at: minsAgo(180) },
      { id: "n2", number: "NCR-2610-013", workOrder: "WO-2610-003", defect: "Panjang frame 2453 mm (USL 2452)", qty: 1, disposition: "open", at: minsAgo(420) },
      { id: "n3", number: "NCR-2610-011", workOrder: "WO-2610-009", defect: "Cat mengelupas setelah curing", qty: 2, disposition: "rework", at: minsAgo(2900) },
      { id: "n4", number: "NCR-2610-009", workOrder: "WO-2610-007", defect: "Bending retak di radius dalam", qty: 1, disposition: "scrap", at: minsAgo(5600) },
    ],
  };
}

// ── Batch & lot (contoh pabrik cat — batch/process) ───────────────────────

function batches(): BatchSummary {
  return {
    recipe: {
      code: "RCP-EPX-GRY",
      name: "Cat epoxy abu-abu (komponen A)",
      batchSize: 500,
      uom: "kg",
      lines: [
        { id: "r1", code: "RES-EPX828", name: "Resin epoxy 828", percent: 48, tolerance: 0.5, uom: "kg" },
        { id: "r2", code: "PIG-TIO2", name: "Pigmen TiO2", percent: 18, tolerance: 1, uom: "kg" },
        { id: "r3", code: "PIG-CB", name: "Carbon black", percent: 0.6, tolerance: 2, uom: "kg" },
        { id: "r4", code: "FIL-BAS", name: "Filler barium sulfat", percent: 20.4, tolerance: 1, uom: "kg" },
        { id: "r5", code: "SOL-XYL", name: "Pelarut xylene", percent: 12, tolerance: 1, uom: "kg" },
        { id: "r6", code: "ADD-DSP", name: "Aditif dispersan", percent: 1, tolerance: 2, uom: "kg" },
      ],
    },
    batchRecord: [
      {
        id: "b1",
        title: "Timbang & masukkan resin",
        body: "Timbang resin epoxy 828 sesuai takaran batch, masukkan ke tangki dispersi TD-02.",
        checks: [
          { id: "b1-scan", kind: "scan", label: "Scan lot resin", expected: "LOT-RES-0912" },
          { id: "b1-w", kind: "measure", label: "Berat resin", spec: { nominal: 240, lsl: 238.8, usl: 241.2, unit: "kg" } },
        ],
      },
      {
        id: "b2",
        title: "Dispersi pigmen",
        body: "Tambahkan TiO2, carbon black dan filler bertahap. Dispersi 1.500 rpm selama 30 menit.",
        caution: "Gunakan masker debu — pigmen halus.",
        checks: [
          { id: "b2-t", kind: "measure", label: "Suhu batch", spec: { nominal: 45, lsl: 35, usl: 55, unit: "°C" } },
          { id: "b2-fine", kind: "measure", label: "Kehalusan (Hegman)", spec: { nominal: 7, lsl: 6.5, usl: 8, unit: "H" } },
        ],
      },
      {
        id: "b3",
        title: "Let-down & QC",
        body: "Tambahkan pelarut dan aditif, aduk 15 menit, ambil sampel untuk viskositas.",
        checks: [
          { id: "b3-visc", kind: "measure", label: "Viskositas", spec: { nominal: 95, lsl: 85, usl: 105, unit: "KU" } },
          { id: "b3-ok", kind: "confirm", label: "Sampel retain disimpan & diberi label" },
        ],
      },
    ],
    lots: [
      { lot: "EPX-GRY-261003-01", item: "Cat epoxy abu-abu A", qty: "492 kg", madeAt: "3 Okt 2026", expiresAt: daysFromNow(360), status: "karantina" },
      { lot: "EPX-GRY-260918-02", item: "Cat epoxy abu-abu A", qty: "488 kg", madeAt: "18 Sep 2026", expiresAt: daysFromNow(345), status: "tersedia" },
      { lot: "RES-0912", item: "Resin epoxy 828", qty: "1.200 kg", madeAt: "12 Sep 2026", expiresAt: daysFromNow(21), status: "tersedia" },
      { lot: "XYL-0801", item: "Pelarut xylene", qty: "180 kg", madeAt: "1 Agu 2026", expiresAt: daysFromNow(-4), status: "ditolak" },
      { lot: "TIO-0820", item: "Pigmen TiO2", qty: "640 kg", madeAt: "20 Agu 2026", expiresAt: daysFromNow(410), status: "tersedia" },
    ],
    yield: { input: 500, output: 488, losses: [{ label: "Sisa di tangki & filter", qty: 7 }, { label: "Sampel QC & retain", qty: 3 }], uom: "kg" },
    genealogy: {
      backward: {
        id: "fg",
        lot: "EPX-GRY-260918-02",
        item: "Cat epoxy abu-abu A",
        qty: "488 kg",
        kind: "fg",
        date: "18 Sep",
        children: [
          { id: "b-res", lot: "RES-0912", item: "Resin epoxy 828", qty: "240 kg", kind: "raw", supplier: "PT Kimia Resindo" },
          { id: "b-tio", lot: "TIO-0820", item: "Pigmen TiO2", qty: "90 kg", kind: "raw", supplier: "CV Pigmen Utama" },
          {
            id: "b-base",
            lot: "BASE-0917",
            item: "Pasta pigmen (antara)",
            qty: "105 kg",
            kind: "wip",
            children: [
              { id: "b-fil", lot: "BAS-0811", item: "Barium sulfat", qty: "102 kg", kind: "raw", supplier: "PT Mineral Jaya" },
              { id: "b-cb", lot: "CB-0705", item: "Carbon black", qty: "3 kg", kind: "raw", supplier: "Import" },
            ],
          },
          { id: "b-xyl", lot: "XYL-0801", item: "Pelarut xylene", qty: "60 kg", kind: "raw", supplier: "PT Petro Solvent" },
        ],
      },
      forward: {
        id: "rm",
        lot: "XYL-0801",
        item: "Pelarut xylene",
        qty: "180 kg",
        kind: "raw",
        supplier: "PT Petro Solvent",
        children: [
          { id: "f1", lot: "EPX-GRY-260918-02", item: "Cat epoxy abu-abu A", qty: "488 kg", kind: "fg", children: [{ id: "f1a", lot: "BC600-2610-0071", item: "Belt Conveyor 600 mm", qty: "1 unit", kind: "fg" }] },
          { id: "f2", lot: "EPX-GRY-260925-01", item: "Cat epoxy abu-abu A", qty: "495 kg", kind: "fg" },
          { id: "f3", lot: "THN-0926", item: "Thinner epoxy", qty: "120 kg", kind: "fg" },
        ],
      },
    },
    parameter: { name: "Suhu tangki dispersi TD-02", unit: "°C", lsl: 35, usl: 55, points: series(5, 30, 46, 12, [22]) },
  };
}

// ── Handlers ───────────────────────────────────────────────────────────────

export function mfgHandlers(base: string) {
  const url = `${base}/mfg`;
  const read = "mfg.workorder.read";
  const write = "mfg.workorder.write";

  const withWo = (id: string) => workOrders.find(id);
  const save = (wo: WorkOrder) => ok(workOrders.update(wo.id, wo));

  return [
    http.get(`${url}/work-orders`, ({ request }) => {
      const s = say(request);
      const g = requireAuth(request, read);
      if (g.response) return g.response;
      return ok(workOrders.list({ ...readListQuery(request), sort: "dueDate:asc" }).rows.map(summary));
    }),

    http.get(`${url}/work-orders/:id`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, read);
      if (g.response) return g.response;
      const wo = withWo(String(params.id));
      return wo ? ok(wo) : notFound(s("Work order tidak ditemukan.", "Work order not found."));
    }),

    http.patch(`${url}/work-orders/:id/status`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, write);
      if (g.response) return g.response;
      const wo = withWo(String(params.id));
      if (!wo) return notFound(s("Work order tidak ditemukan.", "Work order not found."));
      const { status } = (await request.json()) as { status: WoStatus };
      const from = ORDER.indexOf(wo.status);
      const to = ORDER.indexOf(status);
      if (to !== from + 1) return conflict("invalid_transition", s("Status work order hanya bisa maju satu tahap.", "A work order can only advance one stage at a time."));
      if (status === "in_progress" && wo.kit.some((k) => k.picked < k.required)) return conflict("kit_incomplete", s("Kitting belum lengkap — produksi belum bisa dimulai.", "Kitting is incomplete — production cannot start yet."));
      if (status === "qc" && wo.operations.some((o) => o.status !== "done")) return conflict("operations_open", s("Masih ada operasi yang belum selesai.", "Some operations are still open."));
      return save({ ...wo, status });
    }),

    http.post(`${url}/work-orders/:id/kit/:lineId/pick`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "mfg.operation.write");
      if (g.response) return g.response;
      const wo = withWo(String(params.id));
      if (!wo) return notFound(s("Work order tidak ditemukan.", "Work order not found."));
      const { qty } = (await request.json()) as { qty: number };
      const line = wo.kit.find((k) => k.id === params.lineId);
      if (!line) return notFound(s("Baris kitting tidak ditemukan.", "Kitting line not found."));
      if (line.picked + qty > line.required) return conflict("over_pick", s(`${line.name} melebihi kebutuhan.`, `${line.name} exceeds the requirement.`));
      const kit = wo.kit.map((k) => (k.id === line.id ? { ...k, picked: k.picked + qty } : k));
      const status = wo.status === "released" ? "kitting" : wo.status;
      return save({ ...wo, kit, status });
    }),

    http.post(`${url}/work-orders/:id/operations/:opId/start`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "mfg.operation.write");
      if (g.response) return g.response;
      const wo = withWo(String(params.id));
      if (!wo) return notFound(s("Work order tidak ditemukan.", "Work order not found."));
      if (wo.kit.some((k) => k.picked < k.required)) return conflict("kit_incomplete", s("Kitting belum lengkap — operasi belum bisa dimulai.", "Kitting is incomplete — the operation cannot start yet."));
      const op = wo.operations.find((o) => o.id === params.opId);
      if (!op) return notFound(s("Operasi tidak ditemukan.", "Operation not found."));
      if (op.status === "done") return conflict("operation_done", s("Operasi ini sudah selesai.", "This operation is already done."));
      const timer = wo.timers[op.id] ?? { state: "idle", accumulatedSeconds: 0 };
      return save({
        ...wo,
        status: ORDER.indexOf(wo.status) < ORDER.indexOf("in_progress") ? "in_progress" : wo.status,
        operations: wo.operations.map((o) => (o.id === op.id ? { ...o, status: "running", operator: g.user.name } : o)),
        timers: { ...wo.timers, [op.id]: { ...timer, state: "running", startedAt: new Date().toISOString() } },
      });
    }),

    http.post(`${url}/work-orders/:id/operations/:opId/pause`, ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "mfg.operation.write");
      if (g.response) return g.response;
      const wo = withWo(String(params.id));
      if (!wo) return notFound(s("Work order tidak ditemukan.", "Work order not found."));
      const t = wo.timers[String(params.opId)];
      if (!t || t.state !== "running") return conflict("not_running", s("Operasi tidak sedang berjalan.", "The operation is not running."));
      const add = t.startedAt ? Math.floor((Date.now() - new Date(t.startedAt).getTime()) / 1000) : 0;
      return save({
        ...wo,
        operations: wo.operations.map((o) => (o.id === params.opId ? { ...o, status: "paused" } : o)),
        timers: { ...wo.timers, [String(params.opId)]: { state: "paused", accumulatedSeconds: t.accumulatedSeconds + add } },
      });
    }),

    http.post(`${url}/work-orders/:id/operations/:opId/report`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "mfg.operation.write");
      if (g.response) return g.response;
      const wo = withWo(String(params.id));
      if (!wo) return notFound(s("Work order tidak ditemukan.", "Work order not found."));
      const idx = wo.operations.findIndex((o) => o.id === params.opId);
      const op = wo.operations[idx];
      if (!op) return notFound(s("Operasi tidak ditemukan.", "Operation not found."));
      const body = (await request.json()) as { good: number; reject: number; rejectReason?: string };
      const remaining = op.qtyIn - op.qtyGood - op.qtyReject;
      const errors: Record<string, string[]> = {};
      if (body.good < 0 || body.reject < 0) errors.good = [s("Qty tidak boleh negatif.", "Quantity cannot be negative.")];
      if (body.good + body.reject === 0) errors.good = [s("Isi qty baik atau reject.", "Enter a good or reject quantity.")];
      if (body.good + body.reject > remaining) errors.good = [s(`Melebihi qty yang tersisa di operasi ini (${remaining}).`, `Exceeds the quantity left in this operation (${remaining}).`)];
      if (body.reject > 0 && !body.rejectReason) errors.rejectReason = [s("Alasan reject wajib diisi.", "A reject reason is required.")];
      if (Object.keys(errors).length) return invalid(errors);

      const updated = { ...op, qtyGood: op.qtyGood + body.good, qtyReject: op.qtyReject + body.reject };
      const finished = updated.qtyGood + updated.qtyReject >= updated.qtyIn;
      const t = wo.timers[op.id] ?? { state: "idle" as const, accumulatedSeconds: 0 };
      const add = t.state === "running" && t.startedAt ? Math.floor((Date.now() - new Date(t.startedAt).getTime()) / 1000) : 0;
      const ops = wo.operations.map((o, i) => {
        if (i === idx) return { ...updated, status: finished ? ("done" as const) : o.status, actualMinutes: Math.round((t.accumulatedSeconds + add) / 60) };
        if (i === idx + 1) return { ...o, qtyIn: updated.qtyGood, status: o.status === "pending" ? ("ready" as const) : o.status };
        return o;
      });
      const last = ops[ops.length - 1]!;
      return save({
        ...wo,
        operations: ops,
        qtyDone: last.qtyGood,
        status: ops.every((o) => o.status === "done") ? "qc" : wo.status,
        timers: finished ? { ...wo.timers, [op.id]: { state: "done", accumulatedSeconds: t.accumulatedSeconds + add } } : wo.timers,
      });
    }),

    http.post(`${url}/work-orders/:id/as-built`, async ({ request, params }) => {
      const s = say(request);
      const g = requireAuth(request, "mfg.operation.write");
      if (g.response) return g.response;
      const wo = withWo(String(params.id));
      if (!wo) return notFound(s("Work order tidak ditemukan.", "Work order not found."));
      const body = (await request.json()) as { serial: string; checks: Record<string, string> };
      if (wo.asBuilt.some((u) => u.serial === body.serial)) return invalid({ serial: [s("Nomor seri sudah tercatat.", "This serial number is already recorded.")] });
      return save({ ...wo, asBuilt: [...wo.asBuilt, { serial: body.serial, checks: body.checks, builtAt: new Date().toISOString(), by: g.user.name }] });
    }),

    http.get(`${url}/machines`, ({ request }) => {
      const s = say(request);
      const g = requireAuth(request, read);
      return g.response ?? ok(machines());
    }),
    http.get(`${url}/shopfloor`, ({ request }) => {
      const s = say(request);
      const g = requireAuth(request, read);
      return g.response ?? ok(shopfloor(s));
    }),
    http.get(`${url}/quality`, ({ request }) => {
      const s = say(request);
      const g = requireAuth(request, read);
      return g.response ?? ok(quality(s));
    }),
    http.post(`${url}/quality/inspections`, async ({ request }) => {
      const s = say(request);
      const g = requireAuth(request, "mfg.quality.write");
      if (g.response) return g.response;
      const body = (await request.json()) as { workOrderId: string; characteristicId: string; values: number[] };
      const ch = quality(s).characteristics.find((c) => c.id === body.characteristicId);
      const wo = workOrders.find(body.workOrderId);
      if (!ch || !wo) return invalid({ workOrderId: [s("Work order / karakteristik tidak dikenal.", "Unknown work order / characteristic.")] });
      if (!body.values.length) return invalid({ values: [s("Isi minimal satu hasil ukur.", "Enter at least one measurement.")] });
      const pass = body.values.every((v) => v >= ch.spec.lsl && v <= ch.spec.usl);
      return ok(
        inspections.insert({ workOrder: wo.number, characteristic: ch.name, spec: ch.spec, values: body.values, result: pass ? "pass" : "fail", inspector: g.user.name, at: new Date().toISOString() }),
        { status: 201 },
      );
    }),
    http.get(`${url}/batches`, ({ request }) => {
      const s = say(request);
      const g = requireAuth(request, read);
      return g.response ?? ok(batches());
    }),
  ];
}
