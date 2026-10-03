/**
 * Shared tsconfig preset, exported as a plain object for consumption by
 * apps that want to merge it programmatically. Apps typically instead
 * `extends` the root `tsconfig.base.json` directly.
 */
export const tsconfigPreset = {
  compilerOptions: {
    target: "ESNext",
    module: "ESNext",
    moduleResolution: "Bundler",
    strict: true,
    jsx: "react-jsx",
    esModuleInterop: true,
    skipLibCheck: true,
  },
};
