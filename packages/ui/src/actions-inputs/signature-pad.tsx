import { useRef, useState } from "react";
import { ArrowCounterClockwise } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { Button } from "../button";
import { Text } from "../typography";

/**
 * A signature, captured on the glass (`C-SignaturePad`).
 *
 * Drawn on a `canvas` with pointer events rather than touch or mouse ones: a
 * warehouse runs on a stylus, a finger, and occasionally a mouse at the desk,
 * and pointer events are the only API that covers all three without three code
 * paths.
 *
 * Two decisions that matter more than the drawing:
 *
 * - **`touch-action: none` on the canvas.** Without it the browser scrolls the
 *   page while somebody signs, and the signature comes out as a single flick.
 * - **Clear is always available and never confirmed.** A signature is
 *   worthless if it is not the signer's, and a confirmation dialog between a
 *   driver and a second attempt is a dialog they will accept anything to
 *   dismiss.
 *
 * What it captures is an image, not an identity. `L-12` is where a signed
 * document's provenance is settled; this is the stroke on the screen.
 */

export function SignaturePad({
  onChange,
  height = 180,
  label,
  hint,
  labels,
  className,
}: {
  /** The signature as a data URL, or `null` once cleared. */
  onChange: (dataUrl: string | null) => void;
  height?: number;
  label: string;
  hint?: string;
  labels?: Partial<Record<SignatureLabel, string>>;
  className?: string;
}) {
  const text = { ...DEFAULT_LABELS, ...labels };
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [signed, setSigned] = useState(false);

  function context() {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    // The ink follows the theme's foreground rather than a hardcoded black, so
    // a dark terminal does not sign in invisible ink.
    ctx.strokeStyle = getComputedStyle(canvas).color;
    return ctx;
  }

  function point(event: React.PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  return (
    <div className={cn("space-y-2", className)} data-component="signature-pad">
      <Text className="text-sm text-muted-foreground">{label}</Text>

      <div className="rounded-[var(--radius-card)] border-2 border-dashed border-border bg-surface">
        <canvas
          ref={canvasRef}
          height={height}
          width={640}
          aria-label={label}
          // Without this the page scrolls under the stylus and the signature
          // comes out as one flick.
          style={{ touchAction: "none" }}
          className="h-auto w-full text-foreground"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            const ctx = context();
            if (!ctx) return;
            const { x, y } = point(event);
            ctx.beginPath();
            ctx.moveTo(x, y);
            drawing.current = true;
          }}
          onPointerMove={(event) => {
            if (!drawing.current) return;
            const ctx = context();
            if (!ctx) return;
            const { x, y } = point(event);
            ctx.lineTo(x, y);
            ctx.stroke();
          }}
          onPointerUp={() => {
            if (!drawing.current) return;
            drawing.current = false;
            setSigned(true);
            onChange(canvasRef.current?.toDataURL("image/png") ?? null);
          }}
        />
      </div>

      <div className="flex items-center justify-between gap-3">
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : <span />}
        {/* Never behind a confirmation: a dialog between a driver and a second
            attempt is a dialog they will accept anything to dismiss. */}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={!signed}
          onClick={() => {
            const canvas = canvasRef.current;
            const ctx = canvas?.getContext("2d");
            if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
            setSigned(false);
            onChange(null);
          }}
        >
          <ArrowCounterClockwise />
          {text.clear}
        </Button>
      </div>
    </div>
  );
}

type SignatureLabel = "clear";

const DEFAULT_LABELS: Record<SignatureLabel, string> = {
  clear: "Sign again",
};
