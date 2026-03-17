/**
 * @fileoverview placefill 公共类型定义
 */

export type PlaceholderFormat = "double_braces" | "single_braces" | "dollar_braces" | "percent";

export type FillOnError = "collect" | "throw";

export type FillIssueSeverity = "warning" | "error";

export type FillIssueCode =
  | "invalid_values"
  | "invalid_options"
  | "missing_value"
  | "function_error"
  | "circular_reference"
  | "max_depth_exceeded"
  | "invalid_tag_syntax"
  | "unsupported_nested_tags"
  | "invalid_tag_template"
  | "unexpected_error";

export type FillPrimitive = string | number | boolean | bigint | symbol | null | undefined;

export interface FillFunctionContext {
  key: string;
  path: string[];
  values: FillValues;
  options: NormalizedFillOptions;
}

export type FillSyncFunction = (context?: FillFunctionContext) => unknown;

export interface TagTemplateContext {
  tag: string;
  attrs: Record<string, string | true>;
  rawAttrs: string;
  children: string;
  path: string[];
  values: FillValues;
  options: NormalizedFillOptions;
}

export type TagTemplateFunction = (context: TagTemplateContext) => string;

export interface FillValues {
  [key: string]: FillValue;
}

export type FillValue = FillPrimitive | Date | FillValues | FillValue[] | FillSyncFunction;

export type TagTemplate = string | TagTemplateFunction;

export type TagTemplates = Record<string, TagTemplate>;

export interface CompileOptions {
  format?: PlaceholderFormat;
  maxTagDepth?: number;
  cacheKey?: string;
  tags?: TagTemplates;
}

export interface RenderOptions {
  defaultValue?: string | number | boolean | null;
  onError?: FillOnError;
  executeFunctions?: boolean;
  maxDepth?: number;
  treatUndefinedAsMissing?: boolean;
}

export interface FillOptions extends CompileOptions, RenderOptions {
  cacheSize?: number;
}

export interface FillIssue {
  code: FillIssueCode;
  message: string;
  path: string[];
  severity: FillIssueSeverity;
}

export interface FillStats {
  placeholderCount: number;
  replacedCount: number;
  skippedCount: number;
  errorCount: number;
  warningCount: number;
  maxDepth: number;
  durationMs: number;
}

export interface FillResult<T> {
  value: T;
  ok: boolean;
  issues: FillIssue[];
  stats: FillStats;
}

export interface CompiledTemplate<T> {
  readonly issues: FillIssue[];
  readonly options: CompileOptions;
  render(values: FillValues, renderOptions?: RenderOptions): FillResult<FillOutput<T>>;
}

export type FillOutput<T> = T extends string ? string | FillValue : T;

export interface NormalizedCompileOptions {
  cacheKey?: string;
  format: PlaceholderFormat;
  hasTags: boolean;
  maxTagDepth: number;
  tags: TagTemplates;
}

export interface NormalizedFillOptions {
  defaultValue: string | number | boolean | null | undefined;
  defaultValueIsSet: boolean;
  executeFunctions: boolean;
  format: PlaceholderFormat;
  hasTags: boolean;
  maxDepth: number;
  maxTagDepth: number;
  treatUndefinedAsMissing: boolean;
  onError: FillOnError;
  tags: TagTemplates;
}

export type PathResolution = { found: true; value: unknown } | { found: false; value: undefined };

export interface FillRuntimeContext {
  readonly activeObjects: WeakSet<object>;
  readonly issues: FillIssue[];
  readonly keySegmentCache: Map<string, string[]>;
  readonly options: NormalizedFillOptions;
  readonly stats: FillStats;
  readonly valueCache: Map<string, PathResolution>;
  readonly values: FillValues;
  reportIssue(issue: FillIssue): void;
}
