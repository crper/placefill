import { describe, expect, it } from "vite-plus/test";
import config from "../vite.config";

describe("vite config", () => {
  it("排除 worktree 目录，避免重复扫描测试文件", () => {
    expect(config.test?.exclude).toEqual(expect.arrayContaining([".worktrees/**", "worktrees/**"]));
  });

  it("排除 worktree 目录，避免 vp check 扫描隔离工作区", () => {
    expect(config.lint?.ignorePatterns).toEqual(
      expect.arrayContaining([".worktrees/**", "worktrees/**"]),
    );
  });

  it("排除 worktree 目录，避免 benchmark 重复扫描", () => {
    expect(config.test?.benchmark?.exclude).toEqual(
      expect.arrayContaining([".worktrees/**", "worktrees/**"]),
    );
  });
});
