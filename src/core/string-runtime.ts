/**
 * @fileoverview 共享字符串运行时 helper
 */

import { getDefaultReplacement } from "./normalize-options.js";
import { processResolvedValue, resolvePreservedValue } from "./process-value.js";
import { resolvePath } from "./resolve-path.js";
import { createMissingValueIssue } from "./runtime-issues.js";
import type { CompiledStringTemplate } from "./compile-template.js";
import type { FillRuntimeContext } from "../types.js";

type StringRuntimeMode = "string" | "preserve";

export function renderCompiledStringRuntime(
  template: CompiledStringTemplate,
  context: FillRuntimeContext,
): unknown {
  if (template.isPurePlaceholder) {
    const token = template.tokens[0];
    if (!token || token.kind !== "placeholder") {
      return template.source;
    }

    return resolveStringPlaceholderRuntime(
      token.raw,
      token.key,
      context,
      template.path,
      "preserve",
    );
  }

  let output = "";
  let changed = false;

  for (const token of template.tokens) {
    if (token.kind === "text") {
      output += token.value;
      continue;
    }

    const nextValue = resolveStringPlaceholderRuntime(
      token.raw,
      token.key,
      context,
      template.path,
      "string",
    );

    output += nextValue;
    changed = changed || nextValue !== token.raw;
  }

  return changed ? output : template.source;
}

export function resolveStringPlaceholderRuntime(
  rawPlaceholder: string,
  key: string,
  context: FillRuntimeContext,
  path: string[],
  mode: "string",
): string;
export function resolveStringPlaceholderRuntime(
  rawPlaceholder: string,
  key: string,
  context: FillRuntimeContext,
  path: string[],
  mode: "preserve",
): unknown;
export function resolveStringPlaceholderRuntime(
  rawPlaceholder: string,
  key: string,
  context: FillRuntimeContext,
  path: string[],
  mode: StringRuntimeMode,
): unknown {
  context.stats.placeholderCount++;

  if (key.length === 0) {
    context.stats.skippedCount++;
    return rawPlaceholder;
  }

  const resolved = resolvePath(key, context.values, context);
  if (!resolved.found) {
    reportMissingValue(context, key, path);
    const fallback = getDefaultReplacement(context.options);

    if (fallback === undefined) {
      context.stats.skippedCount++;
      return rawPlaceholder;
    }

    context.stats.replacedCount++;
    return fallback;
  }

  const nextValue =
    mode === "preserve"
      ? resolvePreservedValue(resolved.value, rawPlaceholder, context, path, key)
      : processResolvedValue(resolved.value, rawPlaceholder, context, path, key);

  if (typeof nextValue === "string" ? nextValue === rawPlaceholder : false) {
    context.stats.skippedCount++;
  } else {
    context.stats.replacedCount++;
  }

  return nextValue;
}

function reportMissingValue(context: FillRuntimeContext, key: string, path: string[]): void {
  context.reportIssue(createMissingValueIssue(key, path, context.options.defaultValueIsSet));
}
