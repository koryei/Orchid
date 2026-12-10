import { z } from "zod";

/** Hard ceilings applied to every MCP tool input before it reaches Zod. */
export const INPUT_LIMITS = {
  nodes: 2_000,
  depth: 24,
  string: 8_192,
  keys: 128,
  array: 256,
} as const;

/** Keys that would let a payload reach `Object.prototype` if merged blindly. */
export const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Deepest container nesting level of an arbitrary JSON value. */
export function measureDepth(value: unknown, depth = 0): number {
  if (Array.isArray(value)) {
    let deepest = depth;
    for (const item of value) {
      const nested = measureDepth(item, depth + 1);
      if (nested > deepest) {
        deepest = nested;
      }
    }
    return deepest;
  }
  if (value !== null && typeof value === "object") {
    let deepest = depth;
    for (const entry of Object.values(value as Record<string, unknown>)) {
      const nested = measureDepth(entry, depth + 1);
      if (nested > deepest) {
        deepest = nested;
      }
    }
    return deepest;
  }
  return depth;
}

/**
 * Inspect an arbitrary JSON value and report the first hostile trait found:
 * excessive depth/breadth (denial of service), prototype-polluting keys, or
 * oversized/control-character strings. Returns `null` for acceptable input.
 */
export function inspectJson(value: unknown): string | null {
  const budget = { nodes: 0 };
  return walk(value, 0, budget);
}

function walk(value: unknown, depth: number, budget: { nodes: number }): string | null {
  budget.nodes += 1;
  if (budget.nodes > INPUT_LIMITS.nodes) {
    return "payload has too many values";
  }
  if (depth > INPUT_LIMITS.depth) {
    return "payload is nested too deeply";
  }
  if (typeof value === "string") {
    if (value.length > INPUT_LIMITS.string) {
      return "payload string is too long";
    }
    if (CONTROL_CHARS.test(value)) {
      return "payload string contains control characters";
    }
    return null;
  }
  if (Array.isArray(value)) {
    if (value.length > INPUT_LIMITS.array) {
      return "payload array is too long";
    }
    for (const item of value) {
      const problem = walk(item, depth + 1, budget);
      if (problem !== null) {
        return problem;
      }
    }
    return null;
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length > INPUT_LIMITS.keys) {
      return "payload object has too many keys";
    }
    for (const [key, entry] of entries) {
      if (UNSAFE_KEYS.has(key)) {
        return `payload key "${key}" is not allowed`;
      }
      if (key.length > INPUT_LIMITS.keys) {
        return "payload key is too long";
      }
      if (CONTROL_CHARS.test(key)) {
        return "payload key contains control characters";
      }
      const problem = walk(entry, depth + 1, budget);
      if (problem !== null) {
        return problem;
      }
    }
    return null;
  }
  return null;
}

/**
 * Wrap a schema so the *raw* input is inspected before Zod can normalise it.
 * Validating after parsing would let `__proto__` keys slip through, because
 * the parser rebuilds the object without them.
 */
export function guardedJson<T>(schema: z.ZodType<T>): z.ZodType<T> {
  return z.custom<T>(
    (value) => inspectJson(value) === null && schema.safeParse(value).success,
    { message: "payload contains hostile or oversized content" }
  );
}

/** Schema that accepts only JSON values whose nesting depth stays within `max`. */
export function boundedJson(max: number): z.ZodType<unknown> {
  return z.custom<unknown>((value) => measureDepth(value) <= max, {
    message: "payload is nested too deeply",
  });
}
