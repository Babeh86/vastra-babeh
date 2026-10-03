/**
 * The language registry — one entry per language every app in this
 * monorepo speaks. Shared here (rather than duplicated per app) so a
 * new language is one entry in one file, not an edit repeated in every app.
 *
 * `en` is the source of truth: every other language is checked against
 * its key set, and it is the only language eager-loaded into each app's
 * entry bundle (see `index.ts`'s `ensureI18n`) — it is also the fallback,
 * so a key a translation hasn't caught up with still renders in English
 * rather than as a raw key.
 */
export type LanguageDefinition = {
  code: string;
  /**
   * The language's name in its own script. A picker that says "Chinese" is
   * useless to the person who needs it to get out of a language they don't
   * speak.
   */
  endonym: string;
  /** Two glyphs for the account menu, where there's no room for the endonym. */
  short: string;
  /** BCP 47 tag for `Intl.NumberFormat` and friends. */
  intl: string;
  /**
   * Fallback font stack untuk skrip CJK.
   *
   * Tidak satu pun huruf Latin yang ditawarkan membawa glif Han, jadi browser
   * mensubstitusi per karakter. Dibiarkan sendiri, ia bisa memilih huruf Jepang
   * untuk teks Mandarin atau sebaliknya: unifikasi Han memberi kedua skrip
   * codepoint yang sama untuk karakter yang digambar berbeda (直, 骨, 令),
   * sehingga huruf yang salah bukan sekadar gaya lain — bentuk karakternya
   * yang keliru. Karena itu daftar Jepang dan Mandarin tidak bisa disatukan.
   */
  cjkStack: string;
};

/**
 * `zh` dan `ja` dicabut 2026-09-14: produk ini berscope Indonesia
 * (oz-docs/PRODUCT-SCOPE.md tidak menyebut pasar Jepang/Mandarin), dan
 * kedua bahasa itu berarti setiap fitur baru menulis 2 berkas locale yang
 * tidak dibaca siapa pun. Menambah bahasa kembali tetap satu entri di sini
 * (`cjkStack` pada tipe di atas masih ada untuk itu) — riwayat entrinya di
 * git show 1227759:frontend/packages/i18n/src/languages.ts.
 */
export const languageDefinitions = [
  { code: "en", endonym: "English", short: "EN", intl: "en-US", cjkStack: "" },
  { code: "id", endonym: "Bahasa Indonesia", short: "ID", intl: "id-ID", cjkStack: "" },
] as const satisfies readonly LanguageDefinition[];

export const supportedLanguages = languageDefinitions.map(
  (entry) => entry.code,
) as unknown as ReadonlyArray<(typeof languageDefinitions)[number]["code"]>;

export type SupportedLanguage = (typeof languageDefinitions)[number]["code"];

/** English ships eagerly; everything else is fetched on demand. */
export const eagerLanguages = ["en"] as const satisfies readonly SupportedLanguage[];

export const defaultLanguage: SupportedLanguage = "en";

export function isSupportedLanguage(value: unknown): value is SupportedLanguage {
  return typeof value === "string" && (supportedLanguages as readonly string[]).includes(value);
}

export function languageDefinition(code: SupportedLanguage) {
  return languageDefinitions.find((entry) => entry.code === code) ?? languageDefinitions[0];
}
