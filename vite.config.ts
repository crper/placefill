import { defineConfig } from "vite-plus";

export default defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  lint: {
    ignorePatterns: [".worktrees/**", "worktrees/**", "scripts/**"],
    options: {
      typeAware: true,
      typeCheck: true,
    },
  },
  test: {
    benchmark: {
      exclude: [".worktrees/**", "worktrees/**"],
    },
    exclude: [".worktrees/**", "worktrees/**"],
  },
  pack: {
    clean: true,
    dts: {
      tsgo: true,
    },
    entry: ["src/index.ts"],
    exports: true,
    format: ["esm", "cjs"],
    outDir: "dist",
    target: "es2020",
  },
});
