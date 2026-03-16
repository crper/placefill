/**
 * @fileoverview 值序列化工具
 */

export function stringifyValue(value: unknown): string {
  if (value === null) return "null";
  if (value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "symbol") return value.toString();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (typeof value === "function") {
    return value.name ? `[Function ${value.name}]` : "[Function]";
  }
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Error) return value.message;

  try {
    return JSON.stringify(value);
  } catch {
    return "[Unserializable Object]";
  }
}
