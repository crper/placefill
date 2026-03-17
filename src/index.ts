/**
 * @fileoverview placefill 对外导出
 */

export { FillError } from "./errors.js";
export { compile } from "./compile.js";
export { fill } from "./fill.js";

export type {
  CompileOptions,
  CompiledTemplate,
  FillFunctionContext,
  FillIssue,
  FillOptions,
  FillOutput,
  FillResult,
  FillStats,
  FillValue,
  FillValues,
  PlaceholderFormat,
  RenderOptions,
  TagTemplate,
  TagTemplateContext,
  TagTemplateFunction,
  TagTemplates,
} from "./types.js";
