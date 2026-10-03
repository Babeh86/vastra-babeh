import { eslintPreset } from "@ozwals/config";
import i18nextPlugin from "eslint-plugin-i18next";
import ozwalsLocal from "../../eslint-rules/index.js";

export default [
  { ignores: ["public/**", "dist/**"] },
  ...eslintPreset,
  {
    rules: {
      "jsx-a11y/no-autofocus": "off",
      "jsx-a11y/label-has-associated-control": "off",
      "max-lines-per-function": "off",
      "no-restricted-syntax": "off",
    },
  },
  {
    // Semua teks UI lewat t() — locales/{en,id}/<ns>.json. mocks/ adalah
    // "server" (pesannya dua bahasa lewat say()), jadi dikecualikan.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/mocks/**"],
    plugins: { i18next: i18nextPlugin },
    rules: { "i18next/no-literal-string": ["error", { mode: "jsx-text-only" }] },
  },
  {
    files: ["src/mocks/**"],
    plugins: { i18next: i18nextPlugin },
    rules: { "i18next/no-literal-string": "off" },
  },
  {
    plugins: { "ozwals-local": ozwalsLocal },
    rules: { "ozwals-local/money-decimal": "warn" },
  },
  {
    // Tiap halaman menyatakan floorplan-nya.
    files: ["src/**/pages/*Page.tsx"],
    rules: { "ozwals-local/floorplan-annotation": "error" },
  },
  {
    // features/ tidak boleh tahu mock ada. Ini yang menjaga migrasi ke backend
    // sungguhan cukup mematikan VITE_USE_MOCK.
    files: ["src/features/**", "src/pages/**", "src/app/**"],
    ignores: ["src/app/bootstrap.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["@/mocks/*", "**/mocks/**"], message: "UI tidak boleh mengimpor mock. Panggil API lewat <modul>.api.ts." },
          ],
          paths: [
            { name: "@ozwals/mock-server", message: "UI tidak boleh mengimpor mock-server, kecuali tombol reset demo di core/demo.ts." },
          ],
        },
      ],
    },
  },
];
