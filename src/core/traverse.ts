/**
 * @fileoverview 深度遍历引擎
 */

import { replaceString } from "./replace-string.js";
import { isPlainObject, isString } from "../utils/is.js";
import type { FillRuntimeContext } from "../types.js";

function reportCircularReference(context: FillRuntimeContext, path: string[]): void {
  context.reportIssue({
    code: "circular_reference",
    message: `检测到循环引用: ${path.join(".") || "<root>"}`,
    path: [...path],
    severity: "error",
  });
}

export function traverseValue<T>(
  input: T,
  context: FillRuntimeContext,
  path: string[] = [],
  depth = 0,
): T {
  context.stats.maxDepth = Math.max(context.stats.maxDepth, depth);

  const maxDepth = context.options.maxDepth;
  if (depth > maxDepth) {
    context.reportIssue({
      code: "max_depth_exceeded",
      message: `递归深度超过限制: ${maxDepth}`,
      path: [...path],
      severity: "error",
    });
    return input;
  }

  if (isString(input)) {
    return replaceString(input, context, path) as T;
  }

  if (Array.isArray(input)) {
    if (context.activeObjects.has(input)) {
      reportCircularReference(context, path);
      return input;
    }

    context.activeObjects.add(input);
    try {
      let result: unknown[] | null = null;

      for (let index = 0; index < input.length; index++) {
        const current = input[index];
        path.push(String(index));
        const nextValue = traverseValue(current, context, path, depth + 1);
        path.pop();

        if (nextValue !== current && result === null) {
          result = input.slice();
        }

        if (result !== null) {
          result[index] = nextValue;
        }
      }

      return (result ?? input) as T;
    } finally {
      context.activeObjects.delete(input);
    }
  }

  if (!isPlainObject(input)) {
    return input;
  }

  if (context.activeObjects.has(input)) {
    reportCircularReference(context, path);
    return input;
  }

  context.activeObjects.add(input);
  try {
    let result: Record<string, unknown> | null = null;
    const record = input as Record<string, unknown>;

    for (const key of Object.keys(record)) {
      const value = record[key];
      path.push(key);
      const nextValue = traverseValue(value, context, path, depth + 1);
      path.pop();

      if (nextValue !== value && result === null) {
        result = { ...record };
      }

      if (result !== null) {
        result[key] = nextValue;
      }
    }

    return (result ?? input) as T;
  } finally {
    context.activeObjects.delete(input);
  }
}
