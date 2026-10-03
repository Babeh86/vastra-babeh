/**
 * Melarang uang dan kuantitas bertipe `number` di TypeScript.
 *
 * Backend melarang `float64` untuk uang. Di frontend larangan yang sama
 * ditegakkan aturan ini, karena konvensi saja selalu kalah.
 *
 * Kenapa ini bukan kerewelan. `0.1 + 0.2 !== 0.3` di setiap mesin JavaScript.
 * Sebuah faktur yang dijumlahkan di layar lalu dikirim ke server akan berbeda
 * satu sen dari jumlah yang dihitung server, dan selisih satu sen pada ribuan
 * baris adalah selisih yang harus dijelaskan seseorang ke auditor. Angka besar
 * lebih buruk lagi: rupiah melewati `Number.MAX_SAFE_INTEGER` pada angka yang
 * wajar untuk ERP alat berat.
 *
 * Yang benar: `Decimal` dari `@ozwals/types` — string bermarka yang tidak bisa
 * dijumlahkan dengan `+` secara tidak sengaja, diformat lewat `useFormatters()`
 * dan dihitung dengan `decimalOps`.
 */

/** Nama field yang, bila bertipe `number`, hampir pasti uang atau kuantitas. */
const MONEY_PATTERN =
  /^(.*(price|amount|total|subtotal|balance|credit|debit|limit|cost|fee|tax|discount|value)|qty|quantity|onHand|available|reserved)([A-Z].*)?$/;

/** Yang lolos karena memang bukan uang: pencacah, hari, dan persentase bulat. */
const ALLOWED = new Set([
  "paymentTermDays",
  "leadTimeDays",
  "days",
  "count",
  "totalCount",
  "totalRows",
  "totalPages",
  "capacityPct",
  "valueCount",
  // Id pengguna pelepas tahanan kredit (sales epic-1 §2.5), bukan uang.
  "creditReleasedBy",
]);

export default {
  meta: {
    type: "problem",
    docs: {
      description: "Uang dan kuantitas memakai Decimal dari @ozwals/types, bukan number",
    },
    schema: [],
    messages: {
      moneyAsNumber:
        "`{{name}}: number` melanggar aturan uang — uang dan kuantitas memakai `Decimal` dari " +
        "`@ozwals/types`. `0.1 + 0.2 !== 0.3`, dan selisih satu sen pada ribuan baris " +
        "adalah selisih yang harus dijelaskan ke auditor. Format dengan `useFormatters()`, " +
        "hitung dengan `decimalOps`. Kalau field ini memang bukan uang, beri nama yang " +
        "tidak menyiratkannya atau tambahkan ke daftar ALLOWED di aturan ini.",
    },
  },

  create(context) {
    function check(node, nameNode, typeAnnotation) {
      if (!nameNode || !typeAnnotation) return;
      const name = nameNode.name ?? nameNode.value;
      if (typeof name !== "string" || ALLOWED.has(name)) return;
      if (!MONEY_PATTERN.test(name)) return;

      const type = typeAnnotation.typeAnnotation;
      if (!type) return;
      // `number` telanjang maupun `number | null`.
      const isNumber =
        type.type === "TSNumberKeyword" ||
        (type.type === "TSUnionType" && type.types.some((t) => t.type === "TSNumberKeyword"));
      if (!isNumber) return;

      context.report({ node, messageId: "moneyAsNumber", data: { name } });
    }

    return {
      TSPropertySignature(node) {
        check(node, node.key, node.typeAnnotation);
      },
      PropertyDefinition(node) {
        check(node, node.key, node.typeAnnotation);
      },
    };
  },
};
