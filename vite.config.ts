import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
export default defineConfig({
  plugins: [react(), tailwind()],
  resolve: { alias: { crypto: "crypto-browserify", stream: "stream-browserify", buffer: "buffer/", events: "events/", vm: fileURLToPath(new URL("./src/lib/empty.ts", import.meta.url)) } },
  worker: { format: "es" },
  build: { target: "es2022", sourcemap: false },
  test: { environment: "node" },
});
