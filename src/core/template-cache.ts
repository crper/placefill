/**
 * @fileoverview 模板缓存
 */

import type { CompiledTemplate, NormalizedCompileOptions } from "../types.js";

const sharedCaches = new Map<number, ReturnType<typeof createTemplateCache>>();

export function createTemplateCache(limit: number) {
  const store = new Map<string, CompiledTemplate<string>>();

  return {
    get(key: string): CompiledTemplate<string> | undefined {
      const cached = store.get(key);
      if (!cached) {
        return undefined;
      }

      store.delete(key);
      store.set(key, cached);
      return cached;
    },
    set(key: string, value: CompiledTemplate<string>): void {
      if (store.has(key)) {
        store.delete(key);
      }

      store.set(key, value);
      if (store.size <= limit) {
        return;
      }

      const oldest = store.keys().next().value;
      if (oldest) {
        store.delete(oldest);
      }
    },
  };
}

export function getSharedTemplateCache(limit: number) {
  const cached = sharedCaches.get(limit);
  if (cached) {
    return cached;
  }

  const next = createTemplateCache(limit);
  sharedCaches.set(limit, next);
  return next;
}

export function getTemplateCacheKey(
  template: string,
  options: NormalizedCompileOptions,
): string | null {
  if (containsFunctionTag(options) && !options.cacheKey) {
    return null;
  }

  return JSON.stringify([
    template,
    options.format,
    options.maxTagDepth,
    options.cacheKey ?? null,
    stableTagKey(options),
  ]);
}

export function resetTemplateCachesForTest(): void {
  sharedCaches.clear();
}

function containsFunctionTag(options: NormalizedCompileOptions): boolean {
  for (const name of Object.keys(options.tags)) {
    if (typeof options.tags[name] === "function") {
      return true;
    }
  }

  return false;
}

function stableTagKey(options: NormalizedCompileOptions): string {
  if (!options.hasTags) {
    return "";
  }

  return Object.keys(options.tags)
    .sort()
    .map((name) => {
      const template = options.tags[name];
      return typeof template === "string"
        ? `s${name.length}:${name}${template.length}:${template}`
        : `f${name.length}:${name}`;
    })
    .join("");
}
