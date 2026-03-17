import { tmpdir } from "node:os";
import { resolve } from "node:path";

export default {
  build: {
    lib: {
      entry: resolve("scripts/smoke-browser-entry.ts"),
      fileName: () => "smoke-browser.mjs",
      formats: ["es"],
    },
    outDir: resolve(tmpdir(), "placefill-smoke-browser-dist"),
    emptyOutDir: true,
    minify: false,
    target: "es2020",
  },
};
