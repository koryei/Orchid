import { z } from "zod";

/** Maximum structural depth accepted for any MCP tool input. */
export const MAX_INPUT_DEPTH = 32;
/** Maximum number of values accepted in one MCP tool input. */
export const MAX_INPUT_NODES = 5_000;
/** Maximum length of a single string accepted by an MCP tool input. */
export const MAX_STRING_LENGTH = 8_192;
/** Maximum number of entries accepted in a single array. */
export const MAX_ARRAY_LENGTH = 1_024;
/** Maximum length of an object key. */
export const MAX_KEY_LENGTH = 256;

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Iteratively inspect an untrusted value before it reaches a recursive parser.
 *
 * The walk uses an explicit stack (never recursion) so hostile input cannot
 * exhaust the call stack, and it stops as soon as one limit is exceeded so
 * oversized payloads cannot burn CPU. Returns a human readable reason when the
 * value must be refused, otherwise `null`.
 */
export function inspectInput(value: unknown): string | null {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      return `Input contains more than ${MAX_INPUT_NODES} values`;
    }
    const current = entry.value;
    if (typeof current === "string") {
      if (current.length > MAX_STRING_LENGTH) {
        return `String exceeds ${MAX_STRING_LENGTH} characters`;
      }
      continue;
    }
    if (current === null || typeof current !== "object") {
      continue;
    }
    if (entry.depth >= MAX_INPUT_DEPTH) {
      return `Input nests deeper than ${MAX_INPUT_DEPTH} levels`;
    }
    if (Array.isArray(current)) {
      if (current.length > MAX_ARRAY_LENGTH) {
        return `Array contains more than ${MAX_ARRAY_LENGTH} entries`;
      }
      for (const item of current) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
      continue;
    }
    const record = current as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (FORBIDDEN_KEYS.has(key)) {
        return `Forbidden key "${key}" in input`;
      }
      if (key.length > MAX_KEY_LENGTH) {
        return `Key exceeds ${MAX_KEY_LENGTH} characters`;
      }
      stack.push({ value: record[key], depth: entry.depth + 1 });
    }
  }
  return null;
}

/** Sentinel handed to the inner schema when the guard refuses a value. */
const REJECTED = Symbol("rejected-input");

/**
 * Wrap a Zod schema so the bounded-input guard runs first.
 *
 * The guard is iterative and cheap, so deeply nested or oversized payloads are
 * refused before Zod's recursive parser ever sees them.
 */
export function guarded<S extends z.ZodTypeAny>(schema: S): z.ZodType<z.output<S>> {
  return z.preprocess((value: unknown) => (inspectInput(value) === null ? value : REJECTED), schema) as z.ZodType<
    z.output<S>
  >;
}

/** Bounded JSON value accepted as an MCP request body. */
export const jsonValue: z.ZodType<unknown> = z.lazy((): z.ZodTypeAny =>
  z.union([
    z.string().max(MAX_STRING_LENGTH),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValue).max(MAX_ARRAY_LENGTH),
    z.record(jsonValue),
  ])
);

/** Bounded JSON object accepted as an MCP request body. */
export const jsonBody: z.ZodType<Record<string, unknown>> = z.record(jsonValue) as z.ZodType<
  Record<string, unknown>
>;

/** Bounded scalar accepted as a query-string value. */
export const queryValue: z.ZodType<string | number | boolean> = z.union([
  z.string().max(MAX_STRING_LENGTH),
  z.number(),
  z.boolean(),
]);
