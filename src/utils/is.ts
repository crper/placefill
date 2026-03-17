/**
 * @fileoverview 基础类型判断工具
 */

export function hasOwn(target: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(target, key);
}

export function isArrayIndexSegment(value: string): boolean {
  return /^(0|[1-9]\d*)$/.test(value);
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Object.prototype.toString.call(value) === "[object Object]";
}

export function isString(value: unknown): value is string {
  return typeof value === "string";
}
