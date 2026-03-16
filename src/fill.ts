/**
 * @fileoverview fill 主入口实现
 */

import { compile, compileWithNormalizedOptions } from "./compile.js";
import { FillError } from "./errors.js";
import { createRuntimeContext } from "./core/create-runtime-context.js";
import { getSharedTemplateCache, getTemplateCacheKey } from "./core/template-cache.js";
import {
  normalizeCompileOptions,
  normalizeRenderOptions,
  splitFillOptions,
} from "./core/normalize-options.js";
import { createFillResult, createUnexpectedRuntimeIssue, now } from "./core/stats.js";
import { traverseValue } from "./core/traverse.js";
import { isPlainObject } from "./utils/is.js";
import type {
  FillOptions,
  FillOutput,
  FillResult,
  FillRuntimeContext,
  FillValues,
} from "./types.js";

export function fill<T>(
  input: T,
  values: FillValues,
  options?: FillOptions,
): FillResult<FillOutput<T>> {
  if (!isPlainObject(values)) {
    throw new FillError("invalid_values", "fill 的 values 参数必须是对象");
  }

  const { cacheSize, compileOptions, renderOptions } = splitFillOptions(options);
  const normalizedCompileOptions = normalizeCompileOptions(compileOptions);

  if (typeof input === "string") {
    if (cacheSize > 0) {
      const cacheKey = getTemplateCacheKey(input, normalizedCompileOptions);
      if (cacheKey) {
        const cache = getSharedTemplateCache(cacheSize);
        const cached = cache.get(cacheKey);
        if (cached) {
          return cached.render(values, renderOptions) as FillResult<FillOutput<T>>;
        }

        const compiled = compileWithNormalizedOptions(
          input,
          compileOptions,
          normalizedCompileOptions,
        );
        cache.set(cacheKey, compiled as ReturnType<typeof compile<string>>);
        return compiled.render(values, renderOptions) as FillResult<FillOutput<T>>;
      }
    }

    return compile(input, compileOptions).render(values, renderOptions) as FillResult<
      FillOutput<T>
    >;
  }

  const normalized = normalizeRenderOptions(renderOptions, normalizedCompileOptions);
  const startedAt = now();
  const context: FillRuntimeContext = createRuntimeContext(
    values,
    normalized.options,
    normalized.issues,
  );

  try {
    const value = traverseValue(input, context) as FillOutput<T>;
    return createFillResult(value, context.issues, context.stats, startedAt);
  } catch (error) {
    if (error instanceof FillError) {
      throw error;
    }

    context.reportIssue(createUnexpectedRuntimeIssue(error));
    return createFillResult(input as FillOutput<T>, context.issues, context.stats, startedAt);
  }
}
