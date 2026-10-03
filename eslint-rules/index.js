/**
 * Aturan lint milik repo ini sendiri.
 *
 * Berkas ini ada karena aturan sebelumnya ditulis lengkap tetapi tidak
 * pernah dimuat konfigurasi mana pun — plugin yang tidak terpasang adalah
 * dokumentasi yang menyamar sebagai penjaga. Setiap `eslint.config.js` yang
 * relevan mengimpornya secara eksplisit; tidak ada pemuatan ajaib.
 *
 * `floorplan-annotation` adalah aturan itu. Ia dihapus 2026-09-14 justru
 * karena tidak pernah dinyalakan, dan kembali sekarang **dengan bukti
 * merah-lalu-hijau tertulis di PR-nya** — bukan dengan janji bahwa ia aktif.
 */
import moneyDecimal from "./money-decimal.js";
import { floorplanAnnotation, deviationExpired } from "./floorplan-annotation.js";

export default {
  rules: {
    "money-decimal": moneyDecimal,
    "floorplan-annotation": floorplanAnnotation,
    "deviation-expired": deviationExpired,
  },
};
