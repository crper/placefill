/**
 * @fileoverview 共享运行时 issue 构造器
 */

import type { FillIssue, FillIssueSeverity } from "../types.js";

export function createMissingValueIssue(
  key: string,
  path: string[],
  defaultValueIsSet: boolean,
): FillIssue {
  return {
    code: "missing_value",
    message: `找不到占位符 "${key}" 对应的值`,
    path: [...path],
    severity: defaultValueIsSet ? "warning" : "error",
  };
}

export function createCircularReferenceIssue(
  path: string[],
  options: {
    phase?: "compile" | "runtime";
    severity?: FillIssueSeverity;
  } = {},
): FillIssue {
  const phase = options.phase ?? "runtime";

  return {
    code: "circular_reference",
    message:
      phase === "compile"
        ? `编译阶段检测到循环引用: ${path.join(".") || "<root>"}`
        : `检测到循环引用: ${path.join(".") || "<root>"}`,
    path: [...path],
    severity: options.severity ?? (phase === "compile" ? "warning" : "error"),
  };
}

export function createMaxDepthExceededIssue(maxDepth: number, path: string[]): FillIssue {
  return {
    code: "max_depth_exceeded",
    message: `递归深度超过限制: ${maxDepth}`,
    path: [...path],
    severity: "error",
  };
}

export function createUnexpectedRuntimeIssue(error: unknown): FillIssue {
  return {
    code: "unexpected_error",
    message: `未预期的运行时错误: ${error instanceof Error ? error.message : String(error)}`,
    path: [],
    severity: "error",
  };
}
