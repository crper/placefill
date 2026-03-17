/**
 * @fileoverview 编译模板渲染器
 */

import { renderParsedTagTemplate } from "./process-tags.js";
import { replacePlaceholdersInPlainText } from "./replace-string.js";
import { createMaxDepthExceededIssue } from "./runtime-issues.js";
import { renderCompiledStringRuntime } from "./string-runtime.js";
import type { CompiledNode, CompiledStringTemplate } from "./compile-template.js";
import type { FillRuntimeContext } from "../types.js";

export function renderCompiled(
  node: CompiledNode,
  context: FillRuntimeContext,
  depth = 0,
): unknown {
  context.stats.maxDepth = Math.max(context.stats.maxDepth, depth);

  if (depth > context.options.maxDepth) {
    context.reportIssue(
      createMaxDepthExceededIssue(context.options.maxDepth, getCompiledNodePath(node)),
    );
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
      (segment) => replacePlaceholdersInPlainText(segment, context, template.path, false) as string,
    );
  }

  return renderCompiledStringRuntime(template, context);
}
