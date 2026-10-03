const env = import.meta.env;

export const appConfig = {
  name: env.VITE_APP_NAME ?? "Ozwals Prototype",
  /** Default true: prototipe tanpa backend. Set `false` untuk menembak backend sungguhan. */
  useMock: (env.VITE_USE_MOCK ?? "true") !== "false",
  apiBaseUrl: (env.VITE_API_BASE_URL ?? "/api/v1").replace(/\/$/, ""),
  /** Preset warna/font: `sky` (default) | `navy` | `emerald` | `graphite` — lihat design-tokens/css/themes.css. */
  theme: env.VITE_THEME ?? "sky",
};
