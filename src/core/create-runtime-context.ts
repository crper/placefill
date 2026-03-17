/**
 * @fileoverview 运行时上下文工厂
 */

import { FillError } from "../errors.js";
import { createStats } from "./stats.js";
import type { FillIssue, FillRuntimeContext, FillValues, NormalizedFillOptions } from "../types.js";

export function createRuntimeContext(
  values: FillValues,
  options: NormalizedFillOptions,
  initialIssues: FillIssue[] = [],
): FillRuntimeContext {
  const issues = [...initialIssues];
  const stats = createStats();

  for (const issue of initialIssues) {
    if (issue.severity === "warning") {
      stats.warningCount++;
    } else {
      stats.errorCount++;
    }
  }

  return {
    activeObjects: new WeakSet<object>(),
    issues,
    keySegmentCache: new Map(),
    options,
    stats,
    valueCache: new Map(),
    values,
    reportIssue(issue) {
      issues.push(issue);

      if (issue.severity === "warning") {
        stats.warningCount++;
      } else {
        stats.errorCount++;
      }

      if (issue.severity === "error" && options.onError === "throw") {
        throw new FillError(issue.code, issue.message, {
          issue,
          path: issue.path,
          severity: issue.severity,
        });
      }
    },
  };
}
