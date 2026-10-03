declare module "eslint-plugin-jsx-a11y" {
  const plugin: {
    configs: Record<string, unknown>;
    flatConfigs: Record<string, { rules?: Record<string, unknown> }>;
    rules: Record<string, unknown>;
  };
  export default plugin;
}
