import { Caption } from "@ozwals/ui";

// Callers pass the request id directly instead of an opaque `error` for this
// component to sniff.
export function ApiErrorNote({ requestId }: { requestId?: string | null }) {
  if (!requestId) {
    return null;
  }

  return (
    <Caption className="mt-3">
      Request ID: <span className="font-mono">{requestId}</span>
    </Caption>
  );
}
