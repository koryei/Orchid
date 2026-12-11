/**
 * Reusable hostile-input guards shared by the SDK client and the MCP server.
 *
 * These keep untrusted tool/SDK input bounded: nesting depth, payload size and
 * Azure resource names that must never carry path-traversal segments.
 */
import { z } from "zod";

/** Maximum nesting depth accepted for any tool input (stack-exhaustion guard). */
export const MAX_INPUT_DEPTH = 12;

/** Maximum serialized size of a tool input in bytes (DoS guard). */
export const MAX_INPUT_BYTES = 1_048_576;

/** Rejects inputs nested deeper than `limit`. */
export function exceedsDepth(value: unknown, limit = MAX_INPUT_DEPTH, depth = 0): boolean {
  if (depth > limit) {
    return true;
  }
  if (value === null || typeof value !== "object") {
    return false;
  }
  const children = Array.isArray(value) ? value : Object.values(value as Record<string, unknown>);
  return children.some((child) => exceedsDepth(child, limit, depth + 1));
}

/**
 * Bounded, traversal-free Azure resource name.
 *
 * The regex is anchored and free of nested quantifiers, so hostile
 * multi-megabyte names are rejected in linear time.
 */
export function azureName(description: string): z.ZodTypeAny {
  return z
    .string()
    .min(2)
    .max(64)
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/)
    .refine((value: string) => !value.includes(".."), "must not contain path traversal segments")
    .describe(description);
}
