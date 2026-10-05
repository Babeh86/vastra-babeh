/**
 * Semua teks UI lewat i18next. Satu namespace per area:
 *   common    — komponen bersama (@ozwals/ui, @ozwals/platform-ui)
 *   app       — shell prototipe: menu, beranda, login, akun demo
 *   master    — Master Data (part, jasa, mitra, mesin, cabang, user, peran)
 *   settings  — Pengaturan (+ kop surat & cetak dokumen)
 *   inventory — stok, harga Inventory, jenis mutasi & gudang
 *   warehouse — barang masuk/keluar, transfer, stock opname
 *   sales     — quotation, SO, pengiriman, retur, permintaan estimasi
 *   engineering — estimasi HPP (biaya pokok)
 *   mfg       — modul Manufaktur
 *   gallery   — galeri komponen (/design-system)
 * Modul baru: tambah `locales/{en,id}/<ns>.json` lalu daftarkan di `bundles` di bawah.
 *
 * Kedua bahasa dibundel langsung (file kecil) supaya tidak ada kedipan
 * bahasa lain saat halaman pertama dibuka.
 */
import { ensureI18n, i18next, LANGUAGE_STORAGE_KEY, languageDefinition, type SupportedLanguage } from "@ozwals/i18n";
import commonEn from "../locales/en/common.json";
import commonId from "../locales/id/common.json";
import appEn from "../locales/en/app.json";
import appId from "../locales/id/app.json";
import masterEn from "../locales/en/master.json";
import masterId from "../locales/id/master.json";
import settingsEn from "../locales/en/settings.json";
import settingsId from "../locales/id/settings.json";
import inventoryEn from "../locales/en/inventory.json";
import inventoryId from "../locales/id/inventory.json";
import warehouseEn from "../locales/en/warehouse.json";
import warehouseId from "../locales/id/warehouse.json";
import salesEn from "../locales/en/sales.json";
import salesId from "../locales/id/sales.json";
import engineeringEn from "../locales/en/engineering.json";
import engineeringId from "../locales/id/engineering.json";
import mfgEn from "../locales/en/mfg.json";
import mfgId from "../locales/id/mfg.json";
import galleryEn from "../locales/en/gallery.json";
import galleryId from "../locales/id/gallery.json";
// new:module imports

const bundles = {
  en: {
    common: commonEn,
    app: appEn,
    master: masterEn,
    settings: settingsEn,
    inventory: inventoryEn,
    warehouse: warehouseEn,
    sales: salesEn,
    engineering: engineeringEn,
    mfg: mfgEn,
    gallery: galleryEn,
    // new:module en
  },
  id: {
    common: commonId,
    app: appId,
    master: masterId,
    settings: settingsId,
    inventory: inventoryId,
    warehouse: warehouseId,
    sales: salesId,
    engineering: engineeringId,
    mfg: mfgId,
    gallery: galleryId,
    // new:module id
  },
};

export const namespaces = Object.keys(bundles.en) as (keyof typeof bundles.en)[];

// Presentasi ke klien Indonesia: default Bahasa Indonesia, kecuali pengguna sudah memilih.
try {
  if (!localStorage.getItem(LANGUAGE_STORAGE_KEY)) localStorage.setItem(LANGUAGE_STORAGE_KEY, "id");
} catch {
  // ignore
}

ensureI18n({ defaultNS: "common", ns: namespaces, resources: bundles });

export async function changeLanguage(language: SupportedLanguage) {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // ignore
  }
  await i18next.changeLanguage(language);
}

/** BCP 47 tag for Intl formatting of the active language, e.g. `id-ID`. */
export function activeIntlLocale(): string {
  const lang = (i18next.language ?? "id") as SupportedLanguage;
  try {
    return languageDefinition(lang).intl;
  } catch {
    return "id-ID";
  }
}

export { i18next };
