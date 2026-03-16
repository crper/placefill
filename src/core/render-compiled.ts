/**
 * @fileoverview 编译模板渲染器
 */

import { getDefaultReplacement } from "./normalize-options.js";
import { processResolvedValue, resolvePreservedValue } from "./process-value.js";
import { renderParsedTagTemplate } from "./process-tags.js";
import { replacePlaceholdersInText } from "./replace-string.js";
import { resolvePath } from "./resolve-path.js";
import type { CompiledNode, CompiledStringTemplate } from "./compile-template.js";
import type { FillRuntimeContext } from "../types.js";

export function renderCompiled(
  node: CompiledNode,
  context: FillRuntimeContext,
  depth = 0,
): unknown {
  context.stats.maxDepth = Math.max(context.stats.maxDepth, depth);

  if (depth > context.options.maxDepth) {
    context.reportIssue({
      code: "max_depth_exceeded",
      message: `递归深度超过限制: ${context.options.maxDepth}`,
      path: getCompiledNodePath(node),
      severity: "error",
    });
    return getCompiledNodeSource(node);
  }

  switch (node.kind) {
    case "value":
      return node.value;
    case "string":
      return renderCompiledString(node.template, context);
    case "array":
      return renderCompiledArray(node, context, depth + 1);
    case "object":
      return renderCompiledObject(node, context, depth + 1);
  }
}

function getCompiledNodePath(node: CompiledNode): string[] {
  switch (node.kind) {
    case "string":
      return [...node.template.path];
    case "value":
    case "array":
    case "object":
      return [...node.path];
  }
}

function getCompiledNodeSource(node: CompiledNode): unknown {
  switch (node.kind) {
    case "string":
      return node.template.source;
    case "value":
      return node.value;
    case "array":
    case "object":
      return node.source;
  }
}

function renderCompiledArray(
  node: Extract<CompiledNode, { kind: "array" }>,
  context: FillRuntimeContext,
  depth: number,
): unknown[] {
  let result: unknown[] | null = null;

  for (let index = 0; index < node.items.length; index++) {
    const nextValue = renderCompiled(node.items[index]!, context, depth);
    const current = node.source[index];

    if (nextValue !== current && result === null) {
      result = node.source.slice();
    }

    if (result) {
      result[index] = nextValue;
    }
  }

  return result ?? node.source;
}

function renderCompiledObject(
  node: Extract<CompiledNode, { kind: "object" }>,
  context: FillRuntimeContext,
  depth: number,
): Record<string, unknown> {
  let result: Record<string, unknown> | null = null;

  for (const [key, child] of node.entries) {
    const nextValue = renderCompiled(child, context, depth);
    const current = node.source[key];

    if (nextValue !== current && result === null) {
      result = { ...node.source };
    }

    if (result) {
      result[key] = nextValue;
    }
  }

  return result ?? node.source;
}

function renderCompiledString(
  template: CompiledStringTemplate,
  context: FillRuntimeContext,
): unknown {
  if (template.tagParseFailed) {
    return template.source;
  }

  if (template.parsedTags) {
    return renderParsedTagTemplate(
      template.parsedTags,
      context,
      template.path,
      (segment) => replacePlaceholdersInText(segment, context, template.path, false) as string,
    );
  }

  if (template.isPurePlaceholder && template.tokens[0]?.kind === "placeholder") {
    return renderPurePlaceholder(template, context);
  }

  let output = "";
  let changed = false;

  for (const token of template.tokens) {
    if (token.kind === "text") {
      output += token.value;
      continue;
    }

    context.stats.placeholderCount++;

    if (token.key.length === 0) {
      context.stats.skippedCount++;
      output += token.raw;
      continue;
    }

    const resolved = resolvePath(token.key, context.values, context);
    if (!resolved.found) {
      reportMissingValue(context, token.key, template.path);
      const fallback = getDefaultReplacement(context.options);

      if (fallback === undefined) {
        context.stats.skippedCount++;
        output += token.raw;
      } else {
        context.stats.replacedCount++;
        output += fallback;
        changed = true;
      }
      continue;
    }

    const nextValue = processResolvedValue(
      resolved.value,
      token.raw,
      context,
      template.path,
      token.key,
    );

    if (nextValue === token.raw) {
      context.stats.skippedCount++;
      output += token.raw;
      continue;
    }

    context.stats.replacedCount++;
    output += nextValue;
    changed = true;
  }

  return changed ? output : template.source;
}

function renderPurePlaceholder(
  template: CompiledStringTemplate,
  context: FillRuntimeContext,
): unknown {
  const token = template.tokens[0];
  if (!token || token.kind !== "placeholder") {
    return template.source;
  }

  context.stats.placeholderCount++;

  if (token.key.length === 0) {
    context.stats.skippedCount++;
    return template.source;
  }

  const resolved = resolvePath(token.key, context.values, context);
  if (!resolved.found) {
    reportMissingValue(context, token.key, template.path);
    const fallback = getDefaultReplacement(context.options);
    if (fallback === undefined) {
      context.stats.skippedCount++;
      return template.source;
    }
    context.stats.replacedCount++;
    return fallback;
  }

  const nextValue = resolvePreservedValue(
    resolved.value,
    token.raw,
    context,
    template.path,
    token.key,
  );

  if (typeof nextValue === "string" ? nextValue === template.source : false) {
    context.stats.skippedCount++;
    return template.source;
  }

  context.stats.replacedCount++;
  return nextValue;
}

function reportMissingValue(context: FillRuntimeContext, key: string, path: string[]): void {
  context.reportIssue({
    code: "missing_value",
    message: `找不到占位符 "${key}" 对应的值`,
    path: [...path],
    severity: context.options.defaultValueIsSet ? "warning" : "error",
  });
}
