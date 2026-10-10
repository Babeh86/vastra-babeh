/**
 * Daftarkan aturan "in use" master dari sisi penjualan (PRD §4.1): Part yang dipakai baris
 * quotation/SO, dan Customer yang punya quotation/SO, tidak boleh dihapus — hanya dinonaktifkan.
 */
import { registerInUse } from "../master/crud";
import { quotations, orders } from "./state";

export function registerSalesInUse(base: string): void {
  const partUrl = `${base}/master/parts`;
  const customerUrl = `${base}/master/customers`;
  registerInUse((url, id, s) => {
    if (url === partUrl) {
      const used =
        quotations.all().some((q) => q.lines.some((l) => l.refId === id)) ||
        orders.all().some((o) => o.lines.some((l) => l.refId === id));
      return used ? { code: "part_in_use", message: s("Part ini sudah dipakai di quotation/SO. Nonaktifkan saja.", "This part is used in a quotation/SO. Deactivate it instead.") } : null;
    }
    if (url === customerUrl) {
      const used = quotations.all().some((q) => q.customerId === id) || orders.all().some((o) => o.customerId === id);
      return used ? { code: "customer_in_use", message: s("Pelanggan ini sudah dipakai di dokumen penjualan. Nonaktifkan saja.", "This customer is used in sales documents. Deactivate it instead.") } : null;
    }
    return null;
  });
}
