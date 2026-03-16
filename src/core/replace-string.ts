/**
 * @fileoverview 字符串占位符替换
 */

import {
  PLACEHOLDER_PATTERNS,
  SINGLE_PLACEHOLDER_PATTERNS,
  getDefaultReplacement,
  hasPlaceholderPrefix,
} from "./normalize-options.js";
import { processResolvedValue, resolvePreservedValue } from "./process-value.js";
import { parseTagTemplate, renderParsedTagTemplate } from "./process-tags.js";
import { resolvePath } from "./resolve-path.js";
import type { FillRuntimeContext } from "../types.js";

function reportMissingValue(context: FillRuntimeContext, key: string, path: string[]): void {
  context.reportIssue({
    code: "missing_value",
    message: `找不到占位符 "${key}" 对应的值`,
    path: [...path],
    severity: context.options.defaultValueIsSet ? "warning" : "error",
  });
}

export function replacePlaceholdersInText(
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

  const singlePattern = SINGLE_PLACEHOLDER_PATTERNS[context.options.format];
  if (preservePurePlaceholder) {
    const singleMatch = text.match(singlePattern);
    if (singleMatch) {
      const key = singleMatch[1].trim();
      context.stats.placeholderCount++;

      if (key.length === 0) {
        context.stats.skippedCount++;
        return text;
      }

      const resolved = resolvePath(key, context.values, context);
      if (!resolved.found) {
        reportMissingValue(context, key, path);

        const fallback = getDefaultReplacement(context.options);
        if (fallback === undefined) {
          context.stats.skippedCount++;
          return text;
        }

        context.stats.replacedCount++;
        return fallback;
      }

      const nextValue = resolvePreservedValue(resolved.value, text, context, path, key);
      const replaced = typeof nextValue === "string" ? nextValue !== text : true;

      if (replaced) {
        context.stats.replacedCount++;
      } else {
        context.stats.skippedCount++;
      }

      return nextValue;
    }
  }

  const format = context.options.format;
  const pattern = PLACEHOLDER_PATTERNS[format];

  const replaceSegment = (segment: string): string => {
    if (!hasPlaceholderPrefix(segment, format)) {
      return segment;
    }

    if (format === "single_braces") {
      return segment.replace(pattern, (fullMatch, rawKey: string, offset: number, full: string) => {
        const prev = offset > 0 ? full[offset - 1] : "";
        const nextIndex = offset + fullMatch.length;
        const next = nextIndex < full.length ? full[nextIndex] : "";

        if (prev === "{" || next === "}") {
          return fullMatch;
        }

        const key = rawKey.trim();
        context.stats.placeholderCount++;

        if (key.length === 0) {
          context.stats.skippedCount++;
          return fullMatch;
        }

        const resolved = resolvePath(key, context.values, context);
        if (!resolved.found) {
          reportMissingValue(context, key, path);

          const fallback = getDefaultReplacement(context.options);
          if (fallback === undefined) {
            context.stats.skippedCount++;
            return fullMatch;
          }

          context.stats.replacedCount++;
          return fallback;
        }

        const nextValue = processResolvedValue(resolved.value, fullMatch, context, path, key);
        if (nextValue === fullMatch) {
          context.stats.skippedCount++;
        } else {
          context.stats.replacedCount++;
        }
        return nextValue;
      });
    }

    return segment.replace(pattern, (fullMatch, rawKey: string) => {
      const key = rawKey.trim();
      context.stats.placeholderCount++;

      if (key.length === 0) {
        context.stats.skippedCount++;
        return fullMatch;
      }

      const resolved = resolvePath(key, context.values, context);
      if (!resolved.found) {
        reportMissingValue(context, key, path);

        const fallback = getDefaultReplacement(context.options);
        if (fallback === undefined) {
          context.stats.skippedCount++;
          return fullMatch;
        }

        context.stats.replacedCount++;
        return fallback;
      }

      const nextValue = processResolvedValue(resolved.value, fullMatch, context, path, key);
      if (nextValue === fullMatch) {
        context.stats.skippedCount++;
      } else {
        context.stats.replacedCount++;
      }
      return nextValue;
    });
  };

  return replaceSegment(text);
}

export function replaceString(text: string, context: FillRuntimeContext, path: string[]): unknown {
  if (!context.options.hasTags || !text.includes("<") || !/<\/?[A-Za-z]/.test(text)) {
    return replacePlaceholdersInText(text, context, path, true);
  }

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
    (segment) => replacePlaceholdersInText(segment, context, path, false) as string,
  );
}
