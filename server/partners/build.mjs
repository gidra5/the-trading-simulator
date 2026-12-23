// Bundle the same economy for a service without project directory access.
import { build } from "vite";
import { resolve } from "node:path";
await build({
  configFile: false,
  resolve: { alias: [{ find: /^solid-js$/, replacement: resolve("node_modules/solid-js/dist/solid.js") }] },
  build: {
    outDir: ".partners-build",
    target: "esnext",
    minify: false,
    lib: { entry: "src/partners/simulation.ts", formats: ["es"], fileName: () => "engine.mjs" },
  },
});
