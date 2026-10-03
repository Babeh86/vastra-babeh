import { eslintPreset } from "@ozwals/config";

// NOTE: ESLint 9 flat config resolves `eslint.config.js` relative to the
// process cwd, not the linted file's directory. Husky/lint-staged always
// runs from the repo root, so this root config — not any per-package
// eslint.config.js — is what actually lints staged files pre-commit. Every
// per-package config is identical to this one today, so it doesn't matter
// yet; but if a package ever needs an override, `pnpm turbo run lint`
// would honor it while the pre-commit hook silently wouldn't.
export default [...eslintPreset];
