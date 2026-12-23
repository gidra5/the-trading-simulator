import { defineConfig } from "vitest/config";
import solidPlugin from "vite-plugin-solid";
import devtools from "solid-devtools/vite";
import UnocssPlugin from "@unocss/vite";

export default defineConfig({
  plugins: [
    solidPlugin(),
    UnocssPlugin({
      // your config or in uno.config.ts
    }),
  ],
  server: {
    port: 3000,
  },
  build: {
    target: "esnext",
    license: { fileName: "NOTICES.md" },
  },
  test: {
    environment: "node",
  },
});
