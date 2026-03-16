/**
 * @fileoverview 模板编译器
 */

import { PLACEHOLDER_PATTERNS } from "./normalize-options.js";
import { parseTagTemplate, type ParsedTagTemplate } from "./process-tags.js";
import { isPlainObject } from "../utils/is.js";
import type { FillIssue, NormalizedCompileOptions, PlaceholderFormat } from "../types.js";

type TextToken = {
  kind: "text";
  value: string;
};

type PlaceholderToken = {
  key: string;
  kind: "placeholder";
  raw: string;
};

export interface CompiledStringTemplate {
  format: PlaceholderFormat;
  hasTags: boolean;
  isPurePlaceholder: boolean;
  path: string[];
  parsedTags?: ParsedTagTemplate;
  source: string;
  tagParseFailed: boolean;
  tokens: Array<TextToken | PlaceholderToken>;
}

export type CompiledNode =
  | { kind: "value"; path: string[]; value: unknown }
  | { kind: "string"; source: string; template: CompiledStringTemplate }
  | { kind: "array"; items: CompiledNode[]; path: string[]; source: unknown[] }
  | {
      entries: Array<[string, CompiledNode]>;
      kind: "object";
      path: string[];
      source: Record<string, unknown>;
    };

let compileStringTemplateCallCount = 0;

export function compileStringTemplate(
  source: string,
  options: NormalizedCompileOptions,
  path: string[],
  issues: FillIssue[],
): CompiledStringTemplate {
  compileStringTemplateCallCount++;
  const shouldParseTags = options.hasTags && source.includes("<") && /<\/?[A-Za-z]/.test(source);
  let hasTags = false;
  let isPurePlaceholder = false;
  let parsedTags: ParsedTagTemplate | undefined;
  let tagParseFailed = false;
  let tokens: Array<TextToken | PlaceholderToken> = [];

  if (shouldParseTags) {
    const parsed = parseTagTemplate(source, options.maxTagDepth, path, (issue) =>
      issues.push(issue),
    );

    if (parsed.ok && parsed.template) {
      hasTags = parsed.template.hasTag;
      parsedTags = parsed.template;
    } else {
      hasTags = true;
      tagParseFailed = true;
    }
  }

  if (!shouldParseTags) {
    tokens = compilePlaceholderTokens(source, options.format);
    isPurePlaceholder =
      tokens.length === 1 && tokens[0]?.kind === "placeholder" && tokens[0].raw === source;
  }

  return {
    format: options.format,
    hasTags,
    isPurePlaceholder,
    path: [...path],
    parsedTags,
    source,
    tagParseFailed,
    tokens,
  };
}

export function getCompileStringTemplateCallCountForTest(): number {
  return compileStringTemplateCallCount;
}

export function resetCompileStringTemplateCallCountForTest(): void {
  compileStringTemplateCallCount = 0;
}

export function compileTemplateNode(
  input: unknown,
  options: NormalizedCompileOptions,
): { issues: FillIssue[]; root: CompiledNode } {
  const issues: FillIssue[] = [];
  const root = compileNode(input, [], new WeakSet<object>(), options, issues);
  return { issues, root };
}

function compileNode(
  input: unknown,
  path: string[],
  active: WeakSet<object>,
  options: NormalizedCompileOptions,
  issues: FillIssue[],
): CompiledNode {
  if (typeof input === "string") {
    return {
      kind: "string",
      source: input,
      template: compileStringTemplate(input, options, path, issues),
    };
  }

  if (Array.isArray(input)) {
    return compileArrayNode(input, path, active, options, issues);
  }

  if (!isPlainObject(input)) {
    return { kind: "value", path: [...path], value: input };
  }

  return compileObjectNode(input, path, active, options, issues);
}

function compileArrayNode(
  input: unknown[],
  path: string[],
  active: WeakSet<object>,
  options: NormalizedCompileOptions,
  issues: FillIssue[],
): CompiledNode {
  if (active.has(input)) {
    issues.push(createCircularIssue(path));
    return { kind: "value", path: [...path], value: input };
  }

  active.add(input);
  try {
    return {
      kind: "array",
      items: input.map((item, index) =>
        compileNode(item, [...path, String(index)], active, options, issues),
      ),
      path: [...path],
      source: input,
    };
  } finally {
    active.delete(input);
  }
}

function compileObjectNode(
  input: Record<string, unknown>,
  path: string[],
  active: WeakSet<object>,
  options: NormalizedCompileOptions,
  issues: FillIssue[],
): CompiledNode {
  if (active.has(input)) {
    issues.push(createCircularIssue(path));
    return { kind: "value", path: [...path], value: input };
  }

  active.add(input);
  try {
    return {
      entries: Object.keys(input).map((key) => [
        key,
        compileNode(input[key], [...path, key], active, options, issues),
      ]),
      kind: "object",
      path: [...path],
      source: input,
    };
  } finally {
    active.delete(input);
  }
}

function createCircularIssue(path: string[]): FillIssue {
  return {
    code: "circular_reference",
    message: `编译阶段检测到循环引用: ${path.join(".") || "<root>"}`,
    path: [...path],
    severity: "warning",
  };
}

function compilePlaceholderTokens(
  source: string,
  format: PlaceholderFormat,
): Array<TextToken | PlaceholderToken> {
  const pattern = new RegExp(PLACEHOLDER_PATTERNS[format].source, "g");
  const tokens: Array<TextToken | PlaceholderToken> = [];
  let lastIndex = 0;

  for (let match = pattern.exec(source); match; match = pattern.exec(source)) {
    const fullMatch = match[0];
    const rawKey = match[1] ?? "";
    const start = match.index ?? 0;
    const end = start + fullMatch.length;

    if (format === "single_braces") {
      const prev = start > 0 ? source[start - 1] : "";
      const next = end < source.length ? source[end] : "";

      if (prev === "{" || next === "}") {
        continue;
      }
    }

    if (start > lastIndex) {
      tokens.push({ kind: "text", value: source.slice(lastIndex, start) });
    }

    tokens.push({
      key: rawKey.trim(),
      kind: "placeholder",
      raw: fullMatch,
    });
    lastIndex = end;
  }

  if (lastIndex < source.length) {
    tokens.push({ kind: "text", value: source.slice(lastIndex) });
  }

  if (tokens.length === 0) {
    tokens.push({ kind: "text", value: source });
  }

  return tokens;
}
