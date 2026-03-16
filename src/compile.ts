/**
 * @fileoverview compile API
 */

import { FillError } from "./errors.js";
import { compileTemplateNode } from "./core/compile-template.js";
import { createRuntimeContext } from "./core/create-runtime-context.js";
import { normalizeCompileOptions, normalizeRenderOptions } from "./core/normalize-options.js";
import { renderCompiled } from "./core/render-compiled.js";
import { createFillResult, createUnexpectedRuntimeIssue, now } from "./core/stats.js";
import { isPlainObject } from "./utils/is.js";
import type {
  CompileOptions,
  CompiledTemplate,
  FillOutput,
  FillResult,
  FillValues,
  NormalizedCompileOptions,
  RenderOptions,
} from "./types.js";

export function compile<T>(input: T, options?: CompileOptions): CompiledTemplate<T> {
  const rawOptions = options ?? {};
  const normalizedCompileOptions = normalizeCompileOptions(rawOptions);
  return compileWithNormalizedOptions(input, rawOptions, normalizedCompileOptions);
}

export function compileWithNormalizedOptions<T>(
  input: T,
  rawOptions: CompileOptions,
  normalizedCompileOptions: NormalizedCompileOptions,
): CompiledTemplate<T> {
  const compiled = compileTemplateNode(input, normalizedCompileOptions);

  return {
    issues: compiled.issues,
    options: rawOptions,
    render(values: FillValues, renderOptions?: RenderOptions): FillResult<FillOutput<T>> {
      if (!isPlainObject(values)) {
        throw new FillError("invalid_values", "fill 的 values 参数必须是对象");
      }

      const normalizedRender = normalizeRenderOptions(renderOptions, normalizedCompileOptions);
      const startedAt = now();
      const context = createRuntimeContext(values, normalizedRender.options, [
        ...compiled.issues,
        ...normalizedRender.issues,
      ]);

      try {
        const value = renderCompiled(compiled.root, context) as FillOutput<T>;
        return createFillResult(value, context.issues, context.stats, startedAt);
      } catch (error) {
        if (error instanceof FillError) {
          throw error;
        }

        context.reportIssue(createUnexpectedRuntimeIssue(error));
        return createFillResult(input as FillOutput<T>, context.issues, context.stats, startedAt);
      }
    },
  };
}
