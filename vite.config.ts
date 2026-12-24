import { defineConfig } from "vitest/config";
import solidPlugin from "vite-plugin-solid";
import UnocssPlugin from "@unocss/vite";

const singleBundle = process.env.CAPITAL_SINGLE_BUNDLE === "1";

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
    cssCodeSplit: !singleBundle,
    rolldownOptions: {
      output: {
        codeSplitting: singleBundle
          ? false
          : { groups: [{ name: "engine", test: /\/src\/(economy|market|progression|simulation)\// }] },
      },
    },
    license: { fileName: "NOTICES.md" },
  },
  test: {
    environment: "node",
  },
});
