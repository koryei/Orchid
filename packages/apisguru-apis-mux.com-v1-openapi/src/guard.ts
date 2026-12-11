/**
 * Untrusted-input guards shared by the SDK transport and the MCP server.
 *
 * Kept in its own module so the JSON-shape hardening (nesting depth, cycles,
 * prototype-polluting keys) is defined exactly once and cannot drift between
 * the Zod schemas and the fetch layer.
 */

/** Deepest JSON nesting accepted for a request body. */
export const MAX_DEPTH = 16;

/** Keys that can poison an object prototype when merged into a plain object. */
export const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** True when the key would mutate a prototype if assigned. */
export function isPollutingKey(key: string): boolean {
  return POLLUTION_KEYS.has(key);
}

/**
 * Rejects over-deep documents, cyclic references and prototype-polluting keys.
 * Iterative-friendly recursion is bounded by {@link MAX_DEPTH}, so hostile input
 * cannot exhaust the stack.
 */
export function assertSafeBody(value: unknown, depth = 0, seen: WeakSet<object> = new WeakSet()): void {
  if (depth > MAX_DEPTH) {
    throw new Error(`Request body nesting exceeds the limit of ${MAX_DEPTH}`);
  }
  if (value === null || typeof value !== "object") return;
  if (seen.has(value)) {
    throw new Error("Request body must not contain cyclic references");
  }
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) assertSafeBody(item, depth + 1, seen);
  } else {
    for (const key of Object.keys(value)) {
      if (isPollutingKey(key)) {
        throw new Error("Request body must not contain prototype-polluting keys");
      }
      assertSafeBody((value as Record<string, unknown>)[key], depth + 1, seen);
    }
  }
  seen.delete(value);
}
