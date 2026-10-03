/**
 * Shared Prettier preset for ozwals apps/packages, exported as a plain
 * object. Consumers spread this into their own `.prettierrc.cjs`
 * (via `module.exports = { ...prettierPreset }`), following the same
 * pattern as `eslintPreset`/`vitestPreset`.
 */
export const prettierPreset = {
  semi: true,
  singleQuote: false,
  trailingComma: "all",
  printWidth: 100,
  tabWidth: 2,
} as const;
