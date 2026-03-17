/**
 * @fileoverview 共享运行时边界
 */

import { FillError } from "../errors.js";
import { createUnexpectedRuntimeIssue } from "./runtime-issues.js";
import { createFillResult } from "./stats.js";
import type { FillResult, FillRuntimeContext } from "../types.js";

export function executeWithinRuntimeBoundary<T>(
  fallbackValue: T,
  context: FillRuntimeContext,
  startedAt: number,
  execute: () => T,
): FillResult<T> {
  try {
    return createFillResult(execute(), context.issues, context.stats, startedAt);
  } catch (error) {
    if (error instanceof FillError) {
      throw error;
    }

    context.reportIssue(createUnexpectedRuntimeIssue(error));
    return createFillResult(fallbackValue, context.issues, context.stats, startedAt);
  }
}
