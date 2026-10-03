/**
 * Shared ESLint flat config preset for ozwals apps/packages.
 *
 * Individual packages import this into their own `eslint.config.js`
 * (e.g. `export default [...eslintPreset]` or
 * `export default [...eslintPreset, { ...overrides }]`) so common
 * parser/plugin/rule setup stays consistent without forcing every
 * package onto one shared file.
 */
import path from "node:path";
import type { ESLint, Linter } from "eslint";
import js from "@eslint/js";
import globals from "globals";
import tsParser from "@typescript-eslint/parser";
import tsPlugin from "@typescript-eslint/eslint-plugin";
import reactHooksPlugin from "eslint-plugin-react-hooks";
// eslint-plugin-jsx-a11y ships no type declarations (see ./jsx-a11y.d.ts).
import jsxA11yPlugin from "eslint-plugin-jsx-a11y";
import i18nextPlugin from "eslint-plugin-i18next";

const tsRecommendedRules =
  (tsPlugin.configs?.recommended as { rules?: Linter.RulesRecord })?.rules ?? {};
const reactHooksRecommendedRules =
  (reactHooksPlugin.configs?.recommended as { rules?: Linter.RulesRecord })?.rules ?? {};
const jsxA11yRecommendedRules =
  (jsxA11yPlugin.flatConfigs?.recommended as { rules?: Linter.RulesRecord })?.rules ?? {};

/**
 * Import boundary rules:
 *
 * - The host app may import module apps (`@ozwals/app-*`).
 * - Module apps listed in `APP_MODULES` must NOT import each other.
 * - `packages/*` must NOT import from `apps/*` at all (dependency
 *   direction is one-way: packages -> apps, never the reverse).
 *
 * This repo lints the SAME files under two different invocation paths,
 * each of which resolves file paths (and therefore `files` glob matches)
 * differently, so a single mechanism can't cover both:
 *
 *   1. `pnpm turbo run lint` — runs `eslint .` from inside each package
 *      directory. `process.cwd()` reliably identifies the package, and
 *      linted file paths are package-relative (e.g. `src/foo.tsx`).
 *   2. Husky/lint-staged pre-commit — always invokes `eslint` from the
 *      monorepo ROOT (see the NOTE in root `eslint.config.js`), regardless
 *      of which package the staged file belongs to. Here `process.cwd()`
 *      is useless (it's always the repo root), but linted file paths are
 *      repo-root-relative (e.g. `apps/<name>/src/foo.tsx`), so a path-glob
 *      scoped to `apps/<name>/**` matches correctly instead.
 *
 * Relying on `process.cwd()` alone leaves path (2) silently unenforced. Relying on root-relative
 * globs alone breaks path (1) (verified: package-relative paths like
 * `src/foo.tsx` never match an `apps/**` prefix). So both mechanisms are
 * included below, side by side; each is a no-op under the invocation path
 * the other one covers, so they never double-fire for the same file.
 */
// NOTE: hardcoded on purpose (4 apps today) — if a 5th module app is added,
// it MUST be added here too, or it silently gets no import-boundary
// restriction at all (falls through to the "no restriction" branch below).
const APP_MODULES = ["sales", "purchase", "inventory", "finance"];

/** Covers invocation path (1): `pnpm turbo run lint`, cwd = the package itself. */
function buildCwdBasedRestrictedImportPatterns(): string[] {
  const cwd = process.cwd();
  const dirName = path.basename(cwd);
  const parentDirName = path.basename(path.dirname(cwd));

  if (parentDirName === "apps" && APP_MODULES.includes(dirName)) {
    return APP_MODULES.filter((m) => m !== dirName).map((m) => `@ozwals/app-${m}`);
  }

  if (parentDirName === "packages") {
    return ["@ozwals/shell", ...APP_MODULES.map((m) => `@ozwals/app-${m}`)];
  }

  // The host app (or anything else): no restriction.
  return [];
}

const cwdBasedRestrictedImportPatterns = buildCwdBasedRestrictedImportPatterns();

/**
 * Design-system dependency rules:
 *
 * - Radix primitives must go through the unified `radix-ui` package, never
 *   an individual `@radix-ui/react-*` package directly — keeps every Radix
 *   import on one version and one import surface.
 * - `@phosphor-icons/react` is the ONLY icon library (mirrors the source
 *   design system's `ONE_ICON_LIBRARY` rule) — no mixing icon sets.
 *
 * These patterns are merged into every `no-restricted-imports` rule below
 * (rather than added as a standalone config object) because ESLint flat
 * config does not merge `patterns` arrays across config objects that both
 * set `no-restricted-imports` for the same file — the later-applying
 * object's rule value replaces the earlier one entirely. Each of the three
 * places this repo configures `no-restricted-imports` (the main
 * all-files block, per-app boundary configs, and the packages boundary
 * config) must therefore include these patterns directly.
 */
const libraryRestrictionPatterns: Array<{ group: string[]; message: string }> = [
  {
    group: ["@/components/*", "@/components"],
    message:
      "Komponen bersama hanya boleh berasal dari `@ozwals/ui` atau `@ozwals/platform-ui` " +
      ". Direktori `src/components/` di dalam sebuah app adalah salinan, dan " +
      "salinan selalu menjauh dari sumbernya. " +
      "Kalau state app harus bertemu komponen paket, tulis adapter tipis di `src/adapters/`.",
  },
  {
    group: ["@radix-ui/react-*"],
    message:
      "Import individual @radix-ui/react-* package dilarang — gunakan paket terpadu `radix-ui`.",
  },
  {
    group: [
      "lucide-react",
      "react-icons",
      "react-icons/*",
      "@heroicons/react",
      "@heroicons/react/*",
    ],
    message:
      "Satu-satunya icon library yang diizinkan adalah `@phosphor-icons/react`.",
  },
];

/** Covers invocation path (2): pre-commit, cwd = repo root, root-relative file paths. */
function boundaryConfigForApp(name: string): Linter.Config {
  const restrictedApps = APP_MODULES.filter((m) => m !== name).map((m) => `@ozwals/app-${m}`);
  return {
    files: [`apps/${name}/**/*.{ts,tsx,js,jsx}`],
    rules: {
      "no-restricted-imports": [
        "warn",
        {
          patterns: [
            ...restrictedApps.map((pattern) => ({
              group: [pattern, `${pattern}/*`],
              message:
                "Import boundary: lihat bagian 'Konvensi logic & state' di README.md — " +
                "app modul tidak boleh saling import.",
            })),
            ...libraryRestrictionPatterns,
          ],
        },
      ],
    },
  };
}

const packagesBoundaryConfig: Linter.Config = {
  files: ["packages/*/src/**/*.{ts,tsx,js,jsx}"],
  rules: {
    "no-restricted-imports": [
      "warn",
      {
        patterns: [
          {
            group: ["@ozwals/shell", "@ozwals/shell/*", "@ozwals/app-*", "@ozwals/app-*/*"],
            message:
              "Import boundary: lihat bagian 'Konvensi logic & state' di README.md — " +
              "packages/* tidak boleh import dari apps/*.",
          },
          ...libraryRestrictionPatterns,
        ],
      },
    ],
  },
};

export const eslintPreset: Linter.Config[] = [
  {
    ignores: [
      "**/dist/**",
      "**/node_modules/**",
      "**/coverage/**",
      "**/*.config.js",
      "**/*.config.cjs",
      // Vite writes `<config>.timestamp-*.mjs` next to a config while it
      // loads it, then deletes it. Without this, `turbo run lint test` races:
      // ESLint enumerates the file and it is gone by the time ESLint reads
      // it, which crashes the lint task (exit 2) on a random package.
      "**/*.timestamp-*.mjs",
    ],
  },
  js.configs.recommended as Linter.Config,
  {
    files: ["**/*.{ts,tsx,js,jsx}"],
    languageOptions: {
      parser: tsParser as unknown as Linter.Parser,
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
        ecmaFeatures: { jsx: true },
      },
      globals: {
        ...globals.browser,
        ...globals.node,
        ...globals.es2021,
      },
    },
    plugins: {
      "@typescript-eslint": tsPlugin as unknown as ESLint.Plugin,
      "react-hooks": reactHooksPlugin as unknown as ESLint.Plugin,
      "jsx-a11y": jsxA11yPlugin as unknown as ESLint.Plugin,
    },
    rules: {
      ...tsRecommendedRules,
      ...reactHooksRecommendedRules,
      ...jsxA11yRecommendedRules,
      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": "warn",
      "no-undef": "off",
      "no-restricted-imports": [
        "warn",
        {
          patterns: [
            ...cwdBasedRestrictedImportPatterns.map((pattern) => ({
              group: [pattern, `${pattern}/*`],
              message:
                "Import boundary: lihat bagian 'Konvensi logic & state' di README.md — " +
                "app modul tidak boleh saling import, dan packages/* tidak boleh import dari apps/*.",
            })),
            ...libraryRestrictionPatterns,
          ],
        },
      ],
    },
  },
  ...APP_MODULES.map(boundaryConfigForApp),
  packagesBoundaryConfig,
  {
    // Rule: hooks (function names matching /^use[A-Z]/) must NOT be
    // declared directly inside .tsx files — they belong in a co-located
    // .ts file. See README.md "Konvensi logic & state".
    files: ["**/*.tsx"],
    rules: {
      "no-restricted-syntax": [
        "warn",
        {
          selector: "FunctionDeclaration[id.name=/^use[A-Z]/]",
          message:
            "Hook tidak boleh dideklarasikan langsung di file .tsx — pindahkan ke file .ts " +
            "terpisah (co-located), lihat README.md 'Konvensi logic & state'.",
        },
        {
          selector:
            "VariableDeclarator[id.name=/^use[A-Z]/] > :matches(ArrowFunctionExpression, FunctionExpression)",
          message:
            "Hook tidak boleh dideklarasikan langsung di file .tsx — pindahkan ke file .ts " +
            "terpisah (co-located), lihat README.md 'Konvensi logic & state'.",
        },
      ],
      // Rule: keep .tsx files small/focused. Threshold picked against
      // this repo's current largest .tsx file (~58 lines) with headroom
      // so it doesn't warn en masse on existing skeleton code.
      "max-lines-per-function": ["warn", { max: 80, skipBlankLines: true, skipComments: true }],
    },
  },
  // Rule: flag JSX string literals that should go through i18next `t()`
  // instead. Scoped exactly to packages/ui, packages/platform-ui, and
  // apps/*/src/features — NOT applied repo-wide.
  //
  // Severity is WARN: many shared components still carry plain-English
  // strings, and an error-level rule would fail `pnpm lint` on all of them. Warn is consistent with this
  // repo's established policy for skeleton/adoption-stage rules
  // (no-unused-vars, the other custom rules below); revisit once t()
  // wiring covers this scope, then raise to error.
  //
  // Same dual-invocation-path problem as the import-boundary rules above:
  // this block's root-relative globs (`packages/ui/**`, etc) only match
  // when ESLint is invoked from the repo root (pre-commit). They are a
  // no-op under `pnpm turbo run lint` (cwd = the package itself, file
  // paths are package-relative like `src/button.tsx`). To cover that path
  // too, `packages/ui/eslint.config.js` and
  // `packages/platform-ui/eslint.config.js` each add their own
  // package-relative `**/*.tsx` block for this same rule (see
  // `i18nLiteralStringPackageRule` below, exported for them to reuse) —
  // and each app's own `eslint.config.js` would need a `src/features/**`
  // block the same way once that folder actually has files to lint.
  {
    files: [
      "packages/ui/**/*.{ts,tsx}",
      "packages/platform-ui/**/*.{ts,tsx}",
      "apps/*/src/features/**/*.{ts,tsx}",
    ],
    ignores: ["**/*.test.{ts,tsx}"],
    plugins: {
      i18next: i18nextPlugin as unknown as ESLint.Plugin,
    },
    rules: {
      "i18next/no-literal-string": "warn",
    },
  },
];

/**
 * Package-relative complement to the root-relative i18next block above —
 * import and spread this into a package's own `eslint.config.js` (e.g.
 * `packages/ui/eslint.config.js`) so the rule also fires under
 * `pnpm turbo run lint` (cwd = that package), not just pre-commit.
 */
export const i18nLiteralStringPackageRule: Linter.Config = {
  files: ["**/*.tsx"],
  ignores: ["**/*.test.tsx"],
  plugins: {
    i18next: i18nextPlugin as unknown as ESLint.Plugin,
  },
  rules: {
    "i18next/no-literal-string": "warn",
  },
};
