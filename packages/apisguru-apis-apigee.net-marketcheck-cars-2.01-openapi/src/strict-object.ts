import { z } from "zod";

/** Longest string accepted by any MCP input field (denial-of-service bound). */
const MAX_STR = 2048;

/** Keys that would poison an object prototype if copied blindly. */
const POISON = new Set(["__proto__", "constructor", "prototype"]);

/** A bounded string field. */
export function boundedString(min = 1): z.ZodString {
  return z.string().min(min).max(MAX_STR);
}

/** A single path segment: no slashes, no dots-only value, no encodings. */
export const safeSegment = boundedString(1).refine(
  (value) =>
    !/[\\/\u0000\r\n]/.test(value) &&
    value !== "." &&
    value !== ".." &&
    !/(?:%2e|\.){2}/i.test(value),
  { message: "Invalid path segment" }
);

/** A bounded string that must not carry CRLF or NUL characters. */
export const safeText = boundedString(1).refine((value) => !/[\r\n\u0000]/.test(value), {
  message: "Invalid control character",
});

/** Strip prototype-pollution keys from an arbitrary input object. */
export function stripPoison(input: unknown): unknown {
  if (Array.isArray(input)) {
    return input.map(stripPoison);
  }
  if (typeof input === "object" && input !== null) {
    const out: Record<string, unknown> = Object.create(null);
    for (const [key, value] of Object.entries(input)) {
      if (POISON.has(key)) {
        continue;
      }
      out[key] = stripPoison(value);
    }
    return out;
  }
  return input;
}

/**
 * Build a strict Zod object schema from a field map: unknown keys are rejected
 * and the inferred type keeps every declared field.
 */
export function obj<T extends z.ZodRawShape>(fields: T): z.ZodObject<T, "strict"> {
  return z.object(fields).strict();
}
