/**
 * DoS-resistant helper schemas for the MCP server.
 *
 * Every schema here bounds length, count and key size so a hostile payload
 * cannot exhaust memory or trigger catastrophic backtracking inside Zod.
 */
import { z } from "zod";
import { MAX_DEPTH, MAX_NODES, assertSafeInput, assertSafeKey } from "./guard";

/** Longest string accepted by any MCP string field. */
export const MAX_FIELD_LENGTH = 65_536;
/** Longest key accepted in any MCP record field. */
export const MAX_KEY_LENGTH = 256;

/** A bounded string with an optional pattern that is anchored and linear. */
export function boundedString(
  description: string,
  max: number = MAX_FIELD_LENGTH,
  pattern?: RegExp
): z.ZodString {
  const base = z.string().min(1).max(max);
  const withPattern = pattern === undefined ? base : base.regex(pattern);
  return withPattern.describe(description) as z.ZodString;
}

/**
 * A record whose keys are length-capped and prototype-safe and whose values
 * are bounded. Checked with {@link assertSafeKey} via a refine pass so
 * `__proto__` and friends are rejected instead of merged.
 */
export function safeRecord<V extends z.ZodTypeAny>(
  valueSchema: V,
  description: string
): z.ZodType<Record<string, z.infer<V>>> {
  return z
    .record(z.string().max(MAX_KEY_LENGTH), valueSchema)
    .describe(description)
    .refine(
      (value) => Object.keys(value).every((key) => {
        try {
          assertSafeKey(key);
          return true;
        } catch {
          return false;
        }
      }),
      { message: "Record contains a forbidden prototype key" }
    ) as unknown as z.ZodType<Record<string, z.infer<V>>>;
}

/** A bounded array with count limits. */
export function boundedArray<T extends z.ZodTypeAny>(
  item: T,
  description: string,
  min: number,
  max: number
): z.ZodArray<T> {
  return z.array(item).min(min).max(max).describe(description) as z.ZodArray<T>;
}

/**
 * Rejects input that is too deep, too large or carries prototype keys before
 * any schema work happens, so Zod only ever sees bounded data.
 */
export function assertMcpInput(input: unknown): void {
  assertSafeInput(input, "MCP tool input");
}

/** Exposed limits, useful for documentation and tests. */
export const INPUT_LIMITS = {
  maxDepth: MAX_DEPTH,
  maxNodes: MAX_NODES,
  maxFieldLength: MAX_FIELD_LENGTH,
  maxKeyLength: MAX_KEY_LENGTH,
} as const;
