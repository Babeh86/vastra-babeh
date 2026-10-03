import { useTranslation } from "react-i18next";
import { cn } from "@ozwals/utils";

export type FishboneCause = {
  id: string;
  label: string;
  /** Occurrences — ties the diagram to the Pareto it came from. */
  count?: number;
  /** Confirmed root cause: drawn in the danger colour. */
  root?: boolean;
  /** "Why?" one level deeper, listed under the cause. */
  children?: { id: string; label: string }[];
};

export type FishboneCategory = {
  id: string;
  /** Shown as-is; for the standard 6M pass `sixM(t)` ids and let the component label them. */
  label?: string;
  causes: FishboneCause[];
};

/** The classic 6M categories (Man, Machine, Method, Material, Measurement, Environment). */
export const SIX_M = ["man", "machine", "method", "material", "measurement", "environment"] as const;
export type SixM = (typeof SIX_M)[number];

// Layout constants in viewBox units; the SVG scales to its container width.
const ROW = 34; // vertical room per cause (sub-causes add 14 each)
const SUB = 14;
const PAD = 16;
const HEAD_W = 190;
const LABEL_H = 26;
const CAUSE_LINE = 90; // minimum; grows with the label
const CHAR_W = 6.6; // ≈ width of one 12px character, for layout estimates

const labelWidth = (c: FishboneCause) =>
  Math.max(
    (c.label.length + (c.count !== undefined ? String(c.count).length + 3 : 0)) * CHAR_W,
    ...(c.children ?? []).map((x) => (x.label.length + 2) * CHAR_W * 0.92),
  );

const causeHeight = (c: FishboneCause) => ROW + (c.children?.length ?? 0) * SUB;

/**
 * Fishbone (Ishikawa) diagram for root-cause analysis: the problem in the head,
 * categories as bones above and below the spine, causes branching off each
 * bone. Mark the confirmed root cause with `root`, carry counts from the
 * Pareto with `count`, and make causes selectable with `onCauseClick`.
 *
 *   <Fishbone effect="Porositas las" categories={[
 *     { id: "machine", causes: [{ id: "c1", label: "Gas pelindung bocor", count: 9, root: true }] },
 *     { id: "man", causes: [{ id: "c2", label: "Welder belum tersertifikasi" }] },
 *   ]} />
 *
 * Category ids from `SIX_M` are labelled automatically (i18n); any other
 * category needs its own `label`.
 */
export function Fishbone({
  effect,
  categories,
  onCauseClick,
  selectedId,
  className,
}: {
  effect: string;
  categories: FishboneCategory[];
  onCauseClick?: (cause: FishboneCause, category: FishboneCategory) => void;
  selectedId?: string;
  className?: string;
}) {
  const { t } = useTranslation("common");
  const labelOf = (c: FishboneCategory) => c.label ?? ((SIX_M as readonly string[]).includes(c.id) ? t(`ui.fishbone.sixM.${c.id}`) : c.id);

  const top = categories.filter((_, i) => i % 2 === 0);
  const bottom = categories.filter((_, i) => i % 2 === 1);
  const cols = Math.max(top.length, bottom.length, 1);
  const half = (side: FishboneCategory[]) =>
    Math.max(80, ...side.map((c) => LABEL_H + 12 + c.causes.reduce((s, x) => s + causeHeight(x), 0)));
  const hTop = half(top);
  const hBottom = half(bottom);
  // Column width = bone slant + the longest label hanging off it + a gap, so a
  // label never runs into the neighbouring bone (labels extend to the left).
  const slantOf = (side: "top" | "bottom") => (side === "top" ? hTop : hBottom) * 0.45;
  const colWidths = Array.from({ length: cols }, (_, col) => {
    const widest = Math.max(
      CAUSE_LINE,
      ...[top[col], bottom[col]].flatMap((cat) => (cat ? cat.causes.map(labelWidth) : [])),
    );
    return Math.max(170, Math.max(slantOf("top"), slantOf("bottom")) + widest + 36);
  });
  const tipOf = (col: number) => PAD + colWidths.slice(0, col + 1).reduce((s, w) => s + w, 0);
  const W = tipOf(cols - 1) + HEAD_W + 34 + PAD;
  const H = PAD * 2 + hTop + hBottom;
  const spineY = PAD + hTop;
  const spineEnd = W - PAD - HEAD_W;

  const renderBone = (cat: FishboneCategory, col: number, side: "top" | "bottom") => {
    const tipX = tipOf(col); // where the bone meets the spine
    const len = side === "top" ? hTop : hBottom;
    const baseY = side === "top" ? spineY - len + LABEL_H : spineY + len - LABEL_H;
    const slant = len * 0.45;
    const baseX = tipX - slant;
    const at = (f: number) => ({ x: baseX + (tipX - baseX) * f, y: baseY + (spineY - baseY) * f });
    const total = cat.causes.reduce((s, c) => s + causeHeight(c), 0) || 1;
    let acc = 0;

    return (
      <g key={cat.id}>
        <line x1={baseX} y1={baseY} x2={tipX} y2={spineY} className="stroke-foreground/60" strokeWidth={2} />
        <g transform={`translate(${baseX}, ${side === "top" ? baseY - LABEL_H : baseY})`}>
          <rect x={-70} y={0} width={140} height={LABEL_H - 4} rx={6} className="fill-primary" />
          <text x={0} y={(LABEL_H - 4) / 2} dominantBaseline="central" textAnchor="middle" className="fill-primary-foreground text-[12px] font-semibold">
            {labelOf(cat)}
          </text>
        </g>
        {cat.causes.map((cause) => {
          // Spread causes along the bone, proportionally to the room each needs.
          const f = 0.12 + 0.76 * ((acc + causeHeight(cause) / 2) / total);
          acc += causeHeight(cause);
          const p = at(f);
          const lineLen = Math.max(CAUSE_LINE, labelWidth(cause) + 10);
          const selected = selectedId === cause.id;
          const tone = cause.root ? "fill-danger" : selected ? "fill-primary" : "fill-foreground";
          const stroke = cause.root ? "stroke-danger" : selected ? "stroke-primary" : "stroke-foreground/40";
          const clickable = !!onCauseClick;
          return (
            <g
              key={cause.id}
              role={clickable ? "button" : undefined}
              tabIndex={clickable ? 0 : undefined}
              aria-label={cause.label}
              aria-pressed={clickable ? selected : undefined}
              onClick={clickable ? () => onCauseClick(cause, cat) : undefined}
              onKeyDown={
                clickable
                  ? (e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onCauseClick(cause, cat);
                      }
                    }
                  : undefined
              }
              className={cn(clickable && "cursor-pointer outline-none [&:focus-visible_text]:underline")}
            >
              {/* Transparent hit area over the label + line: thin SVG strokes are hard to click. */}
              <rect
                x={p.x - lineLen}
                y={p.y - 22}
                width={lineLen + 6}
                height={28 + (cause.children?.length ?? 0) * SUB}
                fill="transparent"
                pointerEvents="all"
              />
              <line x1={p.x - lineLen} y1={p.y} x2={p.x} y2={p.y} className={stroke} strokeWidth={cause.root || selected ? 2 : 1.25} />
              <circle cx={p.x} cy={p.y} r={cause.root ? 4 : 2.5} className={cause.root ? "fill-danger" : "fill-foreground/50"} />
              <text x={p.x - 10} y={p.y - 6} textAnchor="end" className={cn("text-[12px]", tone, (cause.root || selected) && "font-semibold")}>
                {cause.label}
                {cause.count !== undefined ? <tspan className="fill-muted-foreground font-normal">{` (${cause.count})`}</tspan> : null}
              </text>
              {cause.children?.map((sub, i) => (
                <text key={sub.id} x={p.x - 10} y={p.y + 13 + i * SUB} textAnchor="end" className="fill-muted-foreground text-[11px]">
                  {`↳ ${sub.label}`}
                </text>
              ))}
            </g>
          );
        })}
      </g>
    );
  };

  return (
    <div className={cn("overflow-x-auto rounded-[var(--radius-card)] border border-border bg-surface p-2", className)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full min-w-[720px]" role="group" aria-label={t("ui.fishbone.aria", { effect })}>
        {/* spine + arrow */}
        <line x1={PAD} y1={spineY} x2={spineEnd} y2={spineY} className="stroke-foreground" strokeWidth={3} />
        <polygon points={`${spineEnd},${spineY - 8} ${spineEnd + 14},${spineY} ${spineEnd},${spineY + 8}`} className="fill-foreground" />
        {top.map((c, i) => renderBone(c, i, "top"))}
        {bottom.map((c, i) => renderBone(c, i, "bottom"))}
        {/* head: the effect / problem */}
        <foreignObject x={spineEnd + 18} y={spineY - 44} width={HEAD_W - 20} height={88}>
          <div className="flex h-full items-center rounded-[var(--radius-card)] border-2 border-danger bg-danger/10 px-3 text-sm font-semibold leading-snug text-foreground">
            {effect}
          </div>
        </foreignObject>
      </svg>
    </div>
  );
}
