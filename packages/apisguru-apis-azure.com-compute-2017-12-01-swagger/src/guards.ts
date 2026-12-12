/** Shared structural guards for untrusted JSON-shaped input. */

/** Property names that can pollute an object prototype when copied. */
export const POLLUTED_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** ASCII control characters, which are never valid in names or path segments. */
export const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** True when `value` is a non-null, non-array object. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Detect prototype-polluting keys or nesting deeper than `maxDepth`. */
export function hasUnsafeStructure(value: unknown, maxDepth = 32, depth = 0): boolean {
  if (depth > maxDepth) {
    return true;
  }
  if (Array.isArray(value)) {
    return value.some((item) => hasUnsafeStructure(item, maxDepth, depth + 1));
  }
  if (!isRecord(value)) {
    return false;
  }
  return Object.entries(value).some(
    ([key, nested]) => POLLUTED_KEYS.has(key) || hasUnsafeStructure(nested, maxDepth, depth + 1)
  );
}

/** Remove prototype-polluting keys from a value, keeping everything else intact. */
export function stripPollutedKeys<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripPollutedKeys(item)) as unknown as T;
  }
  if (!isRecord(value)) {
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value)) {
    if (!POLLUTED_KEYS.has(key)) {
      out[key] = stripPollutedKeys(nested);
    }
  }
  return out as unknown as T;
}
