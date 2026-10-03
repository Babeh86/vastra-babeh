import { useState } from "react";

/**
 * Membuka PDF cetak dari server di tab baru — surat jalan, penawaran, sales
 * order, faktur komersial, tanda terima barang. Satu tempat, supaya
 * kelima tombol cetak gagal dengan cara yang sama.
 *
 * Galatnya disimpan untuk strip halaman, bukan toast: cetak yang gagal diam-diam
 * dikira printernya yang rusak, dan toast hilang sebelum sempat dibaca.
 */
export function usePdfPrint(load: () => Promise<Blob>) {
  const [error, setError] = useState<unknown>(null);
  const [isPending, setPending] = useState(false);
  const print = async () => {
    setError(null);
    setPending(true);
    try {
      const blob = await load();
      window.open(URL.createObjectURL(blob), "_blank", "noopener");
    } catch (failure) {
      setError(failure);
    } finally {
      setPending(false);
    }
  };
  return { print, error, isPending };
}
