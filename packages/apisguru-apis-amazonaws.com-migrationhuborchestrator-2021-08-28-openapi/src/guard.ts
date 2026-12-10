/**
 * Defensive payload, key and size guards shared by the SDK and the MCP server.
 *
 * Every helper is pure and dependency-free so it can run inside the
 * zero-dependency SDK bundle.
 */

/** Keys that can mutate an object prototype when merged into plain objects. */
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Returns true when `key` is a prototype-pollution vector. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/** Default maximum nesting depth of an inbound payload. */
export const DEFAULT_MAX_DEPTH = 32;
/** Default maximum number of values in an inbound payload. */
export const DEFAULT_MAX_NODES = 20_000;
/** Default maximum serialized size of an inbound payload, in bytes. */
export const DEFAULT_MAX_BYTES = 1_048_576;
/** Default maximum length of a single string value. */
export const DEFAULT_MAX_STRING = 65_536;

/** Optional overrides for {@link assertBoundedPayload}. */
export interface PayloadLimits {
  readonly maxDepth?: number;
  readonly maxNodes?: number;
  readonly maxBytes?: number;
  readonly maxString?: number;
}

/**
 * Rejects oversized, over-nested or oversized-string payloads before they
 * reach a parser, a Zod schema or `JSON.stringify` (denial-of-service guard).
 *
 * The traversal is iterative, so a hostile payload can never exhaust the
 * JavaScript call stack.
 */
export function assertBoundedPayload(value: unknown, limits: PayloadLimits = {}): void {
  const maxDepth = limits.maxDepth ?? DEFAULT_MAX_DEPTH;
  const maxNodes = limits.maxNodes ?? DEFAULT_MAX_NODES;
  const maxBytes = limits.maxBytes ?? DEFAULT_MAX_BYTES;
  const maxString = limits.maxString ?? DEFAULT_MAX_STRING;
  let serialized: string | undefined;
  try {
    serialized = JSON.stringify(value);
  } catch {
    throw new Error("Payload must be JSON-serializable");
  }
  if (serialized !== undefined && serialized.length > maxBytes) {
    throw new Error("Payload exceeds the maximum serialized size");
  }
  const stack: Array<{ readonly value: unknown; readonly depth: number }> = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      continue;
    }
    nodes += 1;
    if (nodes > maxNodes) {
      throw new Error("Payload exceeds the maximum node budget");
    }
    if (entry.depth > maxDepth) {
      throw new Error("Payload exceeds the maximum nesting depth");
    }
    const item = entry.value;
    if (typeof item === "string") {
      if (item.length > maxString) {
        throw new Error("Payload contains an oversized string value");
      }
      continue;
    }
    if (Array.isArray(item)) {
      for (const child of item) {
        stack.push({ value: child, depth: entry.depth + 1 });
      }
      continue;
    }
    if (item !== null && typeof item === "object") {
      for (const child of Object.values(item as Record<string, unknown>)) {
        stack.push({ value: child, depth: entry.depth + 1 });
      }
    }
  }
}

/**
 * Deep-copies a JSON-ish value while dropping `__proto__`, `constructor` and
 * `prototype` keys, so a hostile body can never pollute a prototype.
 */
export function sanitizeJsonValue(value: unknown, depth = 0): unknown {
  if (depth > DEFAULT_MAX_DEPTH) {
    throw new Error("Payload exceeds the maximum nesting depth");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJsonValue(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (isDangerousKey(key)) {
        continue;
      }
      out[key] = sanitizeJsonValue(item, depth + 1);
    }
    return out;
  }
  return value;
}
