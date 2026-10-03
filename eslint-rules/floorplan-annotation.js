/**
 * Sepuluh bentuk halaman yang sah. Halaman (`*Page.tsx`) wajib menyatakan
 * salah satunya lewat `@floorplan P-xx` + `@reference /design/floorplans/<slug>`.
 */
const FLOORPLANS = [
  ["P-01", "overview"],
  ["P-02", "list-report"],
  ["P-03", "worklist"],
  ["P-04", "object-page"],
  ["P-05", "wizard"],
  ["P-06", "analytical-report"],
  ["P-07", "terminal"],
  ["P-08", "initial-page"],
  ["P-09", "scheduler"],
  ["P-10", "calendar"],
];

function catalog() {
  return {
    ids: new Set(FLOORPLANS.map(([id]) => id)),
    routeOf: new Map(FLOORPLANS.map(([id, slug]) => [id, `/design/floorplans/${slug}`])),
  };
}

const FLOORPLAN = /@floorplan\s+(P-\d\d|\S+)/;
const REFERENCE = /@reference\s+(\S+)/;
const DEVIATION = /@deviation\s+(L-\d\d)([\s\S]*?)(?:\*\/|$)/g;
const UNTIL = /until="(\d{4}-\d{2}-\d{2})"/;

/** Komentar blok teratas sebuah berkas, tempat anotasi wajib berada. */
function leadingComment(context) {
  const comments = context.sourceCode.getAllComments();
  return comments.find((c) => c.type === "Block" && /@floorplan|@deviation/.test(c.value)) ?? null;
}

export const floorplanAnnotation = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Halaman produk wajib menyatakan floorplan-nya dan menunjuk rujukan yang benar-benar ada.",
    },
    schema: [],
    messages: {
      missing:
        "Halaman ini wajib menyatakan bentuknya, mis. @floorplan P-04 diikuti @reference /design/floorplans/object-page.",
      unknownPlan:
        "@floorplan {{id}} bukan salah satu dari sepuluh bentuk ({{known}}). Bentuk yang tidak ada di antaranya adalah temuan yang dibicarakan, bukan yang kesebelas yang dibuat diam-diam.",
      missingReference:
        "@floorplan {{id}} tanpa @reference. Tambahkan: @reference {{expected}} — tanpa rujukan, 'tiru halaman sejenis' berarti meniru tetangga yang dipilih sendiri.",
      wrongReference:
        "@reference {{actual}} tidak cocok dengan @floorplan {{id}}; yang benar {{expected}}.",
      undatedDeviation:
        '@deviation {{rule}} butuh tanggal kedaluwarsa: until="YYYY-MM-DD". Deviasi tanpa tanggal bukan keputusan, ia aturan yang diam-diam dilanggar.',
    },
  },
  create(context) {
    const { ids, routeOf } = catalog();
    return {
      Program() {
        const comment = leadingComment(context);
        const text = comment?.value ?? "";

        const plan = FLOORPLAN.exec(text);
        if (!plan) {
          context.report({ loc: { line: 1, column: 0 }, messageId: "missing" });
          return;
        }
        const id = plan[1];
        if (!ids.has(id)) {
          context.report({
            node: comment,
            messageId: "unknownPlan",
            data: { id, known: [...ids].join(", ") },
          });
          return;
        }

        const expected = routeOf.get(id);
        const ref = REFERENCE.exec(text);
        if (!ref) {
          context.report({ node: comment, messageId: "missingReference", data: { id, expected } });
        } else if (ref[1] !== expected) {
          context.report({
            node: comment,
            messageId: "wrongReference",
            data: { id, expected, actual: ref[1] },
          });
        }

        for (const [, rule, body] of text.matchAll(DEVIATION)) {
          if (!UNTIL.test(body)) {
            context.report({ node: comment, messageId: "undatedDeviation", data: { rule } });
          }
        }
      },
    };
  },
};

/**
 * Deviasi yang sudah lewat tanggalnya — **peringatan, bukan galat**.
 *
 * Utang yang jatuh tempo diberitahukan, tidak memblokir. Yang tertahan oleh
 * galat adalah orang yang kebetulan menyentuh berkas itu hari ini, dan ia
 * hampir tidak pernah orang yang membuat utangnya.
 */
export const deviationExpired = {
  meta: {
    type: "suggestion",
    docs: { description: "Ingatkan ketika sebuah @deviation sudah lewat tanggalnya." },
    schema: [],
    messages: {
      expired:
        "@deviation {{rule}} kedaluwarsa pada {{until}}. Perbaiki, atau sepakati tanggal baru di review — gunanya penanda ini justru supaya ia kembali.",
    },
  },
  create(context) {
    return {
      Program() {
        const comment = leadingComment(context);
        if (!comment) return;
        const today = new Date().toISOString().slice(0, 10);
        for (const [, rule, body] of comment.value.matchAll(DEVIATION)) {
          const until = UNTIL.exec(body);
          if (until && until[1] < today) {
            context.report({
              node: comment,
              messageId: "expired",
              data: { rule, until: until[1] },
            });
          }
        }
      },
    };
  },
};
