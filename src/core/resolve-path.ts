/**
 * @fileoverview 路径解析器
 */

import { KEY_SEGMENT_CACHE_LIMIT, VALUE_CACHE_LIMIT } from "./normalize-options.js";
import { hasOwn, isArrayIndexSegment, isPlainObject } from "../utils/is.js";
import type { FillRuntimeContext, FillValues, PathResolution } from "../types.js";

function trimCache<T>(cache: Map<string, T>, limit: number): void {
  if (cache.size < limit) {
    return;
  }

  const removeCount = Math.max(1, Math.floor(limit * 0.2));
  const keys = cache.keys();
  for (let index = 0; index < removeCount; index++) {
    const current = keys.next();
    if (current.done) {
      break;
    }
    cache.delete(current.value);
  }
}

function getSegments(path: string, context: FillRuntimeContext): string[] {
  const cached = context.keySegmentCache.get(path);
  if (cached) {
    return cached;
  }

  trimCache(context.keySegmentCache, KEY_SEGMENT_CACHE_LIMIT);

  const segments = path.split(".");
  context.keySegmentCache.set(path, segments);
  return segments;
}

function resolveUncached(
  path: string,
  values: FillValues,
  context: FillRuntimeContext,
): PathResolution {
  if (hasOwn(values, path)) {
    return { found: true, value: values[path] };
  }

  if (!path.includes(".")) {
    return { found: false, value: undefined };
  }

  let current: unknown = values;
  const segments = getSegments(path, context);

  for (const segment of segments) {
    if (Array.isArray(current) && isArrayIndexSegment(segment)) {
      const index = Number(segment);
      if (index >= current.length) {
        return { found: false, value: undefined };
      }
      current = current[index];
      continue;
    }

    if (isPlainObject(current) && hasOwn(current, segment)) {
      current = current[segment];
      continue;
    }

    return { found: false, value: undefined };
  }

  return { found: true, value: current };
}

function normalizeResolution(
  resolved: PathResolution,
  context: FillRuntimeContext,
): PathResolution {
  if (context.options.treatUndefinedAsMissing && resolved.found && resolved.value === undefined) {
    return { found: false, value: undefined };
  }

  return resolved;
}

export function resolvePath(
  path: string,
  values: FillValues,
  context: FillRuntimeContext,
): PathResolution {
  if (context.options.executeFunctions) {
    return normalizeResolution(resolveUncached(path, values, context), context);
  }

  const cached = context.valueCache.get(path);
  if (cached) {
    return normalizeResolution(cached, context);
  }

  trimCache(context.valueCache, VALUE_CACHE_LIMIT);

  const resolved = normalizeResolution(resolveUncached(path, values, context), context);
  context.valueCache.set(path, resolved);
  return resolved;
}
