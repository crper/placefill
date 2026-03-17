/**
 * @fileoverview 占位符值处理
 */

import { getDefaultReplacement } from "./normalize-options.js";
import { stringifyValue } from "../utils/stringify.js";
import type { FillFunctionContext, FillRuntimeContext } from "../types.js";

function buildFunctionContext(
  context: FillRuntimeContext,
  key: string,
  path: string[],
): FillFunctionContext {
  return {
    key,
    path: [...path],
    values: context.values,
    options: context.options,
  };
}

function resolveValue(
  value: unknown,
  originalPlaceholder: string,
  context: FillRuntimeContext,
  path: string[],
  key: string,
): unknown {
  if (value === undefined) {
    return getDefaultReplacement(context.options) ?? originalPlaceholder;
  }

  if (value === null) {
    return null;
  }

  if (typeof value === "function") {
    if (!context.options.executeFunctions) {
      return originalPlaceholder;
    }

    try {
      const output = value(buildFunctionContext(context, key, path));
      if (output === undefined) {
        return getDefaultReplacement(context.options) ?? originalPlaceholder;
      }
      if (output === null) {
        return null;
      }
      return output;
    } catch (error) {
      context.reportIssue({
        code: "function_error",
        message: `函数执行失败: ${error instanceof Error ? error.message : String(error)}`,
        path: [...path],
        severity: "error",
      });
      return originalPlaceholder;
    }
  }

  return value;
}

export function resolvePreservedValue(
  value: unknown,
  originalPlaceholder: string,
  context: FillRuntimeContext,
  path: string[],
  key: string,
): unknown {
  return resolveValue(value, originalPlaceholder, context, path, key);
}

export function processResolvedValue(
  value: unknown,
  originalPlaceholder: string,
  context: FillRuntimeContext,
  path: string[],
  key: string,
): string {
  const resolved = resolveValue(value, originalPlaceholder, context, path, key);

  if (resolved === null) {
    return "null";
  }

  if (resolved === undefined) {
    return originalPlaceholder;
  }

  if (typeof resolved === "string") {
    return resolved;
  }

  if (typeof resolved === "number" || typeof resolved === "boolean") {
    return String(resolved);
  }

  if (resolved instanceof Date) {
    return resolved.toISOString();
  }

  return stringifyValue(resolved);
}
