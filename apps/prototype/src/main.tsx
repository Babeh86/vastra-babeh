import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./app/App";
import { appConfig } from "./core/config";
import { ensureDemoVersion } from "./core/demo-version";
import "@fontsource-variable/plus-jakarta-sans";
import "./index.css";

async function bootstrap() {
  // Mock dimuat lewat dynamic import: saat VITE_USE_MOCK=false, seluruh
  // folder mocks/ (dan faker) tidak ikut masuk bundle.
  if (appConfig.useMock) {
    // Bersihkan data demo bentuk lama SEBELUM mock (dan seed-nya) dimuat.
    ensureDemoVersion();
    const { startMocks } = await import("./mocks");
    await startMocks(appConfig.apiBaseUrl);
  }
  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

void bootstrap();
