import { eslintPreset, i18nLiteralStringPackageRule } from "@ozwals/config";
import ozwalsLocal from "../../eslint-rules/index.js";

export default [
  ...eslintPreset,
  i18nLiteralStringPackageRule,
  {
    // Aturan milik repo ini. Didaftarkan eksplisit di tiap config karena
    // `eslint-rules/` tinggal di akar workspace, di luar `@ozwals/config`.
    plugins: { "ozwals-local": ozwalsLocal },
    rules: {
      "ozwals-local/money-decimal": "warn",
    },
  },
];
