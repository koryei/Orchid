/**
 * Hard limits applied to MCP tool input before a semantic Zod schema runs.
 *
 * The MCP schemas accept free-form objects in a few places (`passthrough`
 * property bags and `record(unknown)` bodies), so a hostile caller could
 * otherwise send a deeply nested or oversized payload and exhaust the process.
 */
import { z } from "zod";

/** Limits enforced on every inbound MCP payload. */
export const INPUT_LIMITS = {
  /** Maximum nesting depth of the input document. */
  maxDepth: 12,
  /** Maximum number of object keys across the whole document. */
  maxKeys: 512,
  /** Maximum length of one array. */
  maxArrayLength: 256,
  /** Maximum length of one string value. */
  maxStringLength: 8192,
  /** Maximum total string payload in characters. */
  maxTotalChars: 262_144,
} as const;

const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Walk the input iteratively (never recursively) and return the first limit
 * violation, or `null` when the payload is acceptable.
 *
 * Object identity is tracked while walking: a cyclic payload is rejected
 * instead of being expanded until the process runs out of memory.
 */
export function findInputViolation(root: unknown): string | null {
  const stack: { value: unknown; depth: number }[] = [{ value: root, depth: 0 }];
  const visited = new Set<object>();
  let keys = 0;
  let chars = 0;

  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const { value, depth } = entry;
    if (depth > INPUT_LIMITS.maxDepth) {
      return `Input nesting exceeds ${INPUT_LIMITS.maxDepth} levels`;
    }
    if (value === null || value === undefined) {
      continue;
    }
    if (typeof value === "string") {
      if (value.length > INPUT_LIMITS.maxStringLength) {
        return `Input string exceeds ${INPUT_LIMITS.maxStringLength} characters`;
      }
      chars += value.length;
      if (chars > INPUT_LIMITS.maxTotalChars) {
        return `Input payload exceeds ${INPUT_LIMITS.maxTotalChars} characters`;
      }
      continue;
    }
    if (typeof value === "number" || typeof value === "boolean") {
      continue;
    }
    if (Array.isArray(value)) {
      if (value.length > INPUT_LIMITS.maxArrayLength) {
        return `Input array exceeds ${INPUT_LIMITS.maxArrayLength} items`;
      }
      if (visited.has(value)) {
        return "Cyclic input rejected";
      }
      visited.add(value);
      for (const item of value) {
        stack.push({ value: item, depth: depth + 1 });
      }
      continue;
    }
    if (typeof value === "object") {
      const record = value as Record<string, unknown>;
      if (visited.has(record)) {
        return "Cyclic input rejected";
      }
      visited.add(record);
      for (const key of Object.keys(record)) {
        keys += 1;
        if (keys > INPUT_LIMITS.maxKeys) {
          return `Input object exceeds ${INPUT_LIMITS.maxKeys} keys`;
        }
        if (UNSAFE_KEYS.has(key)) {
          return `Unsafe object key rejected: ${key}`;
        }
        chars += key.length;
        stack.push({ value: record[key], depth: depth + 1 });
      }
      continue;
    }
    return `Unsupported input type: ${typeof value}`;
  }

  return null;
}

/** Throw when the input exceeds {@link INPUT_LIMITS} or hides unsafe keys. */
export function assertBoundedInput(value: unknown): void {
  const violation = findInputViolation(value);
  if (violation !== null) {
    throw new Error(violation);
  }
}

/**
 * Wrap a Zod schema with the bounded-input guard.
 *
 * The guard runs first and reports limit violations as Zod issues, so the
 * resulting schema keeps the usual `safeParse` / `parse` interface.
 */
export function boundedSchema<S extends z.ZodTypeAny>(schema: S): z.ZodTypeAny {
  const guard = z.unknown().superRefine((value: unknown, ctx: z.RefinementCtx) => {
    const violation = findInputViolation(value);
    if (violation !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: violation });
    }
  });
  return guard.pipe(schema);
}
