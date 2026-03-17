/**
 * @fileoverview 统计信息工具
 */

import type { FillIssue, FillResult, FillStats } from "../types.js";

const hasPerformanceNow =
  typeof performance !== "undefined" && typeof performance.now === "function";

export function createStats(): FillStats {
  return {
    placeholderCount: 0,
    replacedCount: 0,
    skippedCount: 0,
    errorCount: 0,
    warningCount: 0,
    maxDepth: 0,
    durationMs: 0,
  };
}

export function now(): number {
  return hasPerformanceNow ? performance.now() : Date.now();
}

export function finalizeStats(stats: FillStats, startedAt: number): FillStats {
  return {
    ...stats,
    durationMs: now() - startedAt,
  };
}

export function createFillResult<T>(
  value: T,
  issues: FillIssue[],
  stats: FillStats,
  startedAt: number,
): FillResult<T> {
  return {
    value,
    ok: stats.errorCount === 0,
    issues,
    stats: finalizeStats(stats, startedAt),
  };
}
