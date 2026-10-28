/** Catat penerimaan langsung dari tugas goods receipt (013): muat PO, lalu pakai dialog GR 012. */
import { usePurchaseOrder } from "@/features/purchase/purchase.api";
import { GoodsReceiptDialog } from "./GoodsReceiptDialog";

export function ReceiptFromTaskDialog({ poId, onClose }: { poId: string | null; onClose: () => void }) {
  const po = usePurchaseOrder(poId ?? undefined).data ?? null;
  return <GoodsReceiptDialog po={poId ? po : null} onClose={onClose} />;
}