/**
 * @fileoverview 字符串占位符替换
 */

import {
  PLACEHOLDER_PATTERNS,
  SINGLE_PLACEHOLDER_PATTERNS,
  hasPlaceholderPrefix,
} from "./normalize-options.js";
import { parseTagTemplate, renderParsedTagTemplate } from "./process-tags.js";
import { resolveStringPlaceholderRuntime } from "./string-runtime.js";
import type { FillRuntimeContext } from "../types.js";

function shouldParseTags(text: string, context: FillRuntimeContext): boolean {
  return context.options.hasTags && text.includes("<") && /<\/?[A-Za-z]/.test(text);
}

function replaceMatchedPlaceholder(
  fullMatch: string,
  rawKey: string,
  context: FillRuntimeContext,
  path: string[],
): string {
  return resolveStringPlaceholderRuntime(fullMatch, rawKey.trim(), context, path, "string");
}

function replacePreservedPurePlaceholder(
  text: string,
  rawKey: string,
  context: FillRuntimeContext,
  path: string[],
): unknown {
  return resolveStringPlaceholderRuntime(text, rawKey.trim(), context, path, "preserve");
}

function replaceTextSegment(text: string, context: FillRuntimeContext, path: string[]): string {
  const format = context.options.format;
  const pattern = PLACEHOLDER_PATTERNS[format];

  if (format === "single_braces") {
    return text.replace(pattern, (fullMatch, rawKey: string, offset: number, full: string) => {
      const prev = offset > 0 ? full[offset - 1] : "";
      const nextIndex = offset + fullMatch.length;
      const next = nextIndex < full.length ? full[nextIndex] : "";

      if (prev === "{" || next === "}") {
        return fullMatch;
      }

      return replaceMatchedPlaceholder(fullMatch, rawKey, context, path);
    });
  }

  return text.replace(pattern, (fullMatch, rawKey: string) =>
    replaceMatchedPlaceholder(fullMatch, rawKey, context, path),
  );
}

export function replacePlaceholdersInPlainText(
  text: string,
  context: FillRuntimeContext,
  path: string[],
  preservePurePlaceholder: boolean,
): unknown {
  if (text.length === 0) {
    return text;
  }

  if (!hasPlaceholderPrefix(text, context.options.format)) {
    return text;
  }

  if (preservePurePlaceholder) {
    const singleMatch = text.match(SINGLE_PLACEHOLDER_PATTERNS[context.options.format]);
    if (singleMatch) {
      return replacePreservedPurePlaceholder(text, singleMatch[1] ?? "", context, path);
    }
  }

  return replaceTextSegment(text, context, path);
}

function replaceTextWithTags(text: string, context: FillRuntimeContext, path: string[]): unknown {
  const parsed = parseTagTemplate(text, context.options.maxTagDepth, path, (issue) =>
    context.reportIssue(issue),
  );
  if (!parsed.ok || !parsed.template) {
    return text;
  }

  return renderParsedTagTemplate(
    parsed.template,
    context,
    path,
    (segment) => replacePlaceholdersInPlainText(segment, context, path, false) as string,
  );
}

export function replacePlaceholdersInText(
  text: string,
  context: FillRuntimeContext,
  path: string[],
  preservePurePlaceholder: boolean,
): unknown {
  if (shouldParseTags(text, context)) {
    return replaceTextWithTags(text, context, path);
  }

  return replacePlaceholdersInPlainText(text, context, path, preservePurePlaceholder);
}

export function replaceString(text: string, context: FillRuntimeContext, path: string[]): unknown {
  return replacePlaceholdersInText(text, context, path, true);
}
