import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig(({ command }) => ({
  plugins: [react()],
  envDir: "src",
  esbuild: { jsxDev: command !== "build" },
  define: {
    "process.env.NODE_ENV": JSON.stringify(
      command === "build" ? "production" : "development",
    ),
  },
  server: { proxy: { "/api": "http://127.0.0.1:4000" } },
  build: { sourcemap: false },
}));
