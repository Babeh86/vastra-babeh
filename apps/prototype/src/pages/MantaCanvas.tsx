/**
 * One manta, seen from above.
 *
 * Two swept wings and a body, the shape the brand mark is built from. Drawn
 * as SVG rather than imported as an image so it takes the page's own
 * gradient and scales to any size without a second asset — and so it can
 * flap, which a static asset cannot.
 *
 * The wings scale about the body's centre line: on a flat silhouette that
 * reads as the wing flexing, which is what a manta actually does. Both
 * wings move together, because a real one does not row.
 */
function Manta({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg
      viewBox="0 0 240 152"
      className={["h-full w-full overflow-visible", className].filter(Boolean).join(" ")}
      style={style}
      aria-hidden="true"
      focusable="false"
    >
      <g className="manta-flap origin-[120px_60px]">
        {/* Left wing, then the same curve mirrored. Each wing closes on the
            body's centre line rather than on itself — that is what makes the
            two halves meet into one animal instead of reading as two leaves
            with a gap down the middle. */}
        <path d="M112 34 C 92 16, 50 22, 6 42 C 54 58, 98 90, 120 150 Z" fill="url(#manta-wing)" />
        <path
          d="M128 34 C 148 16, 190 22, 234 42 C 186 58, 142 90, 120 150 Z"
          fill="url(#manta-wing)"
        />
        {/* The body, over the seam: brighter, so the shape reads as lit from
            below the way the mark does. */}
        <path d="M112 34 L 128 34 L 120 150 Z" fill="url(#manta-body)" />
      </g>
    </svg>
  );
}

/**
 * Deep water, with mantas in it — the login page's brand illustration.
 *
 * Everything is CSS/SVG, no canvas element, no animation library, no sprite sheet. Each manta
 * drifts on its own two-axis loop — X and Y run at different periods, so
 * the paths never visibly repeat.
 *
 * The motion is additive: position comes from the element's own classes,
 * and the `manta-drift`/`manta-bob`/`manta-flap` keyframes (in
 * `@ozwals/config/tailwind/theme.css`) only add a transform on top. No `animation-fill-mode`,
 * which is what makes reduced motion safe — the app-wide
 * `prefers-reduced-motion` rule collapses the animation, the transform
 * falls away, and each manta sits exactly where the composition put it.
 */
export function MantaCanvas({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={["pointer-events-none absolute inset-0 overflow-hidden", className]
        .filter(Boolean)
        .join(" ")}
    >
      {/* The gradients live once, at the top: three mantas reference one
          definition rather than three copies of it. `--manta-deep/mid/glow`
          are set on the panel that renders this component (`LoginPage`). */}
      <svg className="absolute size-0" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="manta-wing" x1="0" y1="0" x2="0.3" y2="1">
            <stop offset="0%" stopColor="var(--manta-deep)" />
            <stop offset="55%" stopColor="var(--manta-mid)" />
            <stop offset="100%" stopColor="var(--manta-glow)" />
          </linearGradient>
          <linearGradient id="manta-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--manta-deep)" />
            <stop offset="100%" stopColor="var(--manta-glow)" />
          </linearGradient>
        </defs>
      </svg>

      {/* Light from the surface. Two wide, heavily blurred shafts leaning the
          same way, so the water has a top and a bottom. */}
      <div className="absolute -top-1/4 left-[10%] h-[150%] w-40 rotate-12 bg-[image:var(--sheen-strong)] blur-2xl" />
      <div className="absolute -top-1/4 left-[45%] h-[150%] w-24 rotate-6 bg-[image:var(--sheen-soft)] blur-2xl" />

      {/* Three depths. The far one is small, faint and slow; the near one is
          large, brighter and quicker — the usual trick for a flat panel to
          read as water with room in it. */}
      <span
        className="manta-drift absolute left-[12%] top-[13%] w-36 opacity-30 blur-[1.5px]"
        style={
          {
            "--drift-x": "22%",
            "--drift-x-time": "26s",
            "--drift-y": "-14%",
            "--drift-y-time": "11s",
            "--flap-time": "6s",
          } as React.CSSProperties
        }
      >
        <span className="manta-bob block">
          <Manta className="-rotate-6" />
        </span>
      </span>

      <span
        className="manta-drift absolute right-[9%] top-[38%] w-52 opacity-45 blur-[0.5px]"
        style={
          {
            "--drift-x": "-18%",
            "--drift-x-time": "19s",
            "--drift-y": "12%",
            "--drift-y-time": "8s",
            "--flap-time": "4.6s",
            "--delay": "-3s",
          } as React.CSSProperties
        }
      >
        <span className="manta-bob block">
          <Manta className="rotate-3" />
        </span>
      </span>

      <span
        className="manta-drift absolute bottom-[9%] left-[2%] w-72 opacity-75"
        style={
          {
            "--drift-x": "26%",
            "--drift-x-time": "15s",
            "--drift-y": "-9%",
            "--drift-y-time": "6.5s",
            "--flap-time": "3.8s",
            "--delay": "-1.4s",
          } as React.CSSProperties
        }
      >
        <span className="manta-bob block">
          <Manta className="-rotate-3" />
        </span>
      </span>
    </div>
  );
}
