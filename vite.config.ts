import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
/** Lets the processor models use several cores. */
const ISO = { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" };
export default defineConfig({
  plugins: [react(), tailwind()],
  resolve: { alias: { crypto: "crypto-browserify", stream: "stream-browserify", buffer: "buffer/", events: "events/", vm: fileURLToPath(new URL("./src/lib/empty.ts", import.meta.url)) } },
  server: { headers: ISO }, preview: { headers: ISO },
  optimizeDeps: { exclude: ["@wllama/wllama"] },
  worker: { format: "es" },
  build: { target: "es2022", sourcemap: false },
  test: { environment: "node" },
});
