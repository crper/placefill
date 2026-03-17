/**
 * @fileoverview 选项标准化与占位符格式定义
 */

import { FillError } from "../errors.js";
import { hasOwn, isPlainObject } from "../utils/is.js";
import type {
  CompileOptions,
  FillOptions,
  FillOnError,
  FillIssue,
  NormalizedCompileOptions,
  NormalizedFillOptions,
  PlaceholderFormat,
  RenderOptions,
  TagTemplateFunction,
} from "../types.js";

export const DEFAULT_MAX_DEPTH = 100;
export const DEFAULT_CACHE_SIZE = 200;
export const KEY_SEGMENT_CACHE_LIMIT = 1000;
export const VALUE_CACHE_LIMIT = 1000;

const DOUBLE_BRACES_KEY_PATTERN = "[^{}]+";
const PLACEHOLDER_SEGMENT_PATTERN = "[A-Za-z0-9_$-]+";
const PATH_LIKE_KEY_PATTERN = `${PLACEHOLDER_SEGMENT_PATTERN}(?:\\.${PLACEHOLDER_SEGMENT_PATTERN})*`;

export const PLACEHOLDER_PATTERNS: Readonly<Record<PlaceholderFormat, RegExp>> = {
  double_braces: new RegExp(`\\{\\{\\s*(${DOUBLE_BRACES_KEY_PATTERN})\\s*\\}\\}`, "g"),
  single_braces: new RegExp(`\\{(${PATH_LIKE_KEY_PATTERN})\\}`, "g"),
  dollar_braces: new RegExp(`\\$\\{(${PATH_LIKE_KEY_PATTERN})\\}`, "g"),
  percent: new RegExp(`%(${PATH_LIKE_KEY_PATTERN})%`, "g"),
};

export const SINGLE_PLACEHOLDER_PATTERNS: Readonly<Record<PlaceholderFormat, RegExp>> = {
  double_braces: new RegExp(`^\\{\\{\\s*(${DOUBLE_BRACES_KEY_PATTERN})\\s*\\}\\}$`),
  single_braces: new RegExp(`^\\{(${PATH_LIKE_KEY_PATTERN})\\}$`),
  dollar_braces: new RegExp(`^\\$\\{(${PATH_LIKE_KEY_PATTERN})\\}$`),
  percent: new RegExp(`^%(${PATH_LIKE_KEY_PATTERN})%$`),
};

const VALID_FORMATS = new Set<PlaceholderFormat>([
  "double_braces",
  "single_braces",
  "dollar_braces",
  "percent",
]);

const VALID_ON_ERROR = new Set<FillOnError>(["collect", "throw"]);

function formatUnknown(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }

  try {
    return JSON.stringify(value);
  } catch {
    return Object.prototype.toString.call(value);
  }
}

function isPlaceholderFormat(value: unknown): value is PlaceholderFormat {
  return typeof value === "string" && VALID_FORMATS.has(value as PlaceholderFormat);
}

function isFillOnError(value: unknown): value is FillOnError {
  return typeof value === "string" && VALID_ON_ERROR.has(value as FillOnError);
}

function normalizeDepth(value: unknown, label: string): number {
  if (value === undefined) {
    return DEFAULT_MAX_DEPTH;
  }

  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new FillError("invalid_options", `${label} 必须是非负数`);
  }

  return Math.floor(value);
}

function ensureOptionsObject(value: unknown, label: string): Record<string, unknown> {
  if (value === undefined) {
    return {};
  }

  if (!isPlainObject(value)) {
    throw new FillError("invalid_options", `${label} 必须是对象`);
  }

  return value as Record<string, unknown>;
}

function normalizeCacheSize(value: unknown): number {
  if (value === undefined) {
    return DEFAULT_CACHE_SIZE;
  }

  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new FillError("invalid_options", "cacheSize 必须是非负数");
  }

  return Math.floor(value);
}

export function hasPlaceholderPrefix(text: string, format: PlaceholderFormat): boolean {
  switch (format) {
    case "double_braces":
      return text.includes("{{") && text.includes("}}");
    case "single_braces":
      return text.includes("{") && text.includes("}");
    case "dollar_braces":
      return text.includes("${") && text.includes("}");
    case "percent":
      const first = text.indexOf("%");
      if (first === -1) {
        return false;
      }
      return text.indexOf("%", first + 1) !== -1;
  }
}

export function getDefaultReplacement(options: NormalizedFillOptions): string | undefined {
  if (!options.defaultValueIsSet) {
    return undefined;
  }

  if (options.defaultValue === null) {
    return "null";
  }

  return String(options.defaultValue);
}

function normalizeTags(rawTags: unknown): Record<string, string | TagTemplateFunction> {
  const tags: Record<string, string | TagTemplateFunction> = {};

  if (rawTags === undefined) {
    return tags;
  }

  if (!isPlainObject(rawTags)) {
    throw new FillError("invalid_options", "tags 必须是键值对对象");
  }

  for (const name of Object.keys(rawTags)) {
    const template = (rawTags as Record<string, unknown>)[name];
    if (typeof template !== "string" && typeof template !== "function") {
      throw new FillError("invalid_options", `标签模板 "${name}" 必须是字符串或函数`);
    }
    tags[name] = template as string | TagTemplateFunction;
  }

  return tags;
}

export function normalizeCompileOptions(input?: CompileOptions): NormalizedCompileOptions {
  const raw = ensureOptionsObject(input, "compile 选项");

  const formatValue = raw.format;
  if (formatValue !== undefined && !isPlaceholderFormat(formatValue)) {
    throw new FillError("invalid_options", `不支持的占位符格式: ${formatUnknown(formatValue)}`);
  }
  const format: PlaceholderFormat = formatValue ?? "double_braces";

  const tags = normalizeTags(raw.tags);

  if (raw.cacheKey !== undefined && typeof raw.cacheKey !== "string") {
    throw new FillError("invalid_options", "cacheKey 必须是字符串");
  }

  return {
    cacheKey: raw.cacheKey as string | undefined,
    format,
    hasTags: Object.keys(tags).length > 0,
    maxTagDepth: normalizeDepth(raw.maxTagDepth, "maxTagDepth"),
    tags,
  };
}

export function normalizeRenderOptions(
  input?: RenderOptions,
  compileOptions?: NormalizedCompileOptions,
): { issues: FillIssue[]; options: NormalizedFillOptions } {
  const raw = ensureOptionsObject(input, "render 选项");
  const issues: FillIssue[] = [];

  for (const key of ["format", "maxTagDepth", "tags", "cacheKey"]) {
    if (key in raw) {
      issues.push({
        code: "invalid_options",
        message: `renderOptions 不能覆盖 compile option: ${key}`,
        path: [],
        severity: "warning",
      });
    }
  }

  const onErrorValue = raw.onError;
  if (onErrorValue !== undefined && !isFillOnError(onErrorValue)) {
    throw new FillError("invalid_options", `不支持的错误策略: ${formatUnknown(onErrorValue)}`);
  }
  const onError: FillOnError = onErrorValue ?? "collect";

  if (raw.executeFunctions !== undefined && typeof raw.executeFunctions !== "boolean") {
    throw new FillError("invalid_options", "executeFunctions 必须是布尔值");
  }

  if (
    raw.defaultValue !== undefined &&
    raw.defaultValue !== null &&
    typeof raw.defaultValue !== "string" &&
    typeof raw.defaultValue !== "number" &&
    typeof raw.defaultValue !== "boolean"
  ) {
    throw new FillError("invalid_options", "defaultValue 必须是字符串、数字、布尔值或 null");
  }

  if (
    raw.treatUndefinedAsMissing !== undefined &&
    typeof raw.treatUndefinedAsMissing !== "boolean"
  ) {
    throw new FillError("invalid_options", "treatUndefinedAsMissing 必须是布尔值");
  }

  const defaultValueIsSet = hasOwn(raw, "defaultValue") && raw.defaultValue !== undefined;

  return {
    issues,
    options: {
      defaultValue: raw.defaultValue,
      defaultValueIsSet,
      executeFunctions: raw.executeFunctions ?? false,
      format: compileOptions?.format ?? "double_braces",
      hasTags: compileOptions?.hasTags ?? false,
      maxDepth: normalizeDepth(raw.maxDepth, "maxDepth"),
      maxTagDepth: compileOptions?.maxTagDepth ?? DEFAULT_MAX_DEPTH,
      treatUndefinedAsMissing: raw.treatUndefinedAsMissing ?? false,
      onError,
      tags: compileOptions?.tags ?? {},
    },
  };
}

export function splitFillOptions(input?: FillOptions): {
  cacheSize: number;
  compileOptions: CompileOptions;
  renderOptions: RenderOptions;
} {
  const raw = ensureOptionsObject(input, "fill 选项");

  return {
    cacheSize: normalizeCacheSize(raw.cacheSize),
    compileOptions: {
      cacheKey: raw.cacheKey as CompileOptions["cacheKey"],
      format: raw.format as PlaceholderFormat | undefined,
      maxTagDepth: raw.maxTagDepth as number | undefined,
      tags: raw.tags as CompileOptions["tags"],
    },
    renderOptions: {
      defaultValue: raw.defaultValue as RenderOptions["defaultValue"],
      executeFunctions: raw.executeFunctions as boolean | undefined,
      maxDepth: raw.maxDepth as number | undefined,
      onError: raw.onError as FillOnError | undefined,
      treatUndefinedAsMissing: raw.treatUndefinedAsMissing as boolean | undefined,
    },
  };
}

export function normalizeOptions(input?: FillOptions): NormalizedFillOptions {
  const { compileOptions, renderOptions } = splitFillOptions(input);
  return normalizeRenderOptions(renderOptions, normalizeCompileOptions(compileOptions)).options;
}
