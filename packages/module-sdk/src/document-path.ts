/**
 * Alamat halaman sebuah dokumen, dari kosakata jenis dokumen server — kosakata
 * yang sama dengan jejak aktivitas (`/activity?entity=`) dan dokumen pembuat
 * pergerakan stok (`document.type`).
 *
 * Satu peta, di kontrak Shell↔App, karena yang menautkan dokumen milik modul
 * lain adalah layar lintas modul (kartu stok, halaman part, halaman
 * pelanggan) yang tidak boleh saling mengimpor. Peta di setiap layar berarti
 * satu jenis baru ditambahkan di satu tempat dan dilupakan di tempat lain.
 *
 * `null` = dokumen itu belum punya halaman sendiri; penaut menampilkan nomornya
 * saja, bukan tautan yang berakhir di 404.
 */
const PATHS: Record<string, (id: string, no?: string) => string> = {
  sales_quotation: (id) => `/sales/quotations/${id}`,
  sales_order: (id) => `/sales/orders/${id}`,
  SO: (id) => `/sales/orders/${id}`,
  sales_delivery: (id) => `/sales/deliveries/${id}`,
  sales_return: (_id, no) => `/sales/returns${searchOf(no)}`,
  customer_invoice: (id) => `/finance/invoices/${id}`,
  purchase_order: (id) => `/purchase/orders/${id}`,
  goods_receipt: (id) => `/purchase/goods-receipts/${id}`,
  vendor_bill: (id) => `/purchase/vendor-bills/${id}`,
  purchase_requisition: (_id, no) => `/purchase/requisitions${searchOf(no)}`,
  stock_count: (id) => `/inventory/cycle-count/${id}`,
  journal: (id) => `/finance/journal?open=${encodeURIComponent(id)}`,
};

function searchOf(no?: string): string {
  return no ? `?search=${encodeURIComponent(no)}` : "";
}

export function documentPath(type: string | undefined, id: string, no?: string): string | null {
  if (!type) return null;
  const path = PATHS[type];
  return path ? path(id, no) : null;
}
