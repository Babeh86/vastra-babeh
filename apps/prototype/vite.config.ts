import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Library besar dipisah ke chunk sendiri: di-cache terpisah dari kode
        // app, dan hanya diunduh oleh halaman yang memakainya.
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (/[\\/](react|react-dom|react-is|scheduler|use-sync-external-store|react-router|react-router-dom)[\\/]/.test(id)) return "react";
          if (/[\\/](recharts|d3-[^\\/]+|victory-vendor)[\\/]/.test(id)) return "charts";
          if (/[\\/](dhtmlx-gantt|react-big-calendar)[\\/]/.test(id)) return "scheduling";
          if (/[\\/](write-excel-file)[\\/]/.test(id)) return "excel";
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5180,
    // Dipakai hanya saat VITE_USE_MOCK=false: diteruskan ke backend sungguhan.
    proxy: {
      "/api": {
        target: process.env.VITE_API_PROXY_TARGET ?? "http://localhost:8081",
        changeOrigin: true,
      },
    },
  },
});
