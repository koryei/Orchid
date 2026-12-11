import { z } from "zod";
import {
  MAX_JSON_DEPTH,
  MAX_JSON_ITEMS,
  MAX_JSON_STRING,
  MAX_PATH_SEGMENT,
  isTraversalSegment,
  isUnsafeKey,
} from "./security";

/**
 * Bounded Zod schemas for the MCP surface.
 *
 * Every schema caps string length, collection size and nesting depth so a
 * hostile payload cannot exhaust memory, blow the stack, or backtrack a
 * regex, and every schema refuses prototype-polluting object keys.
 */

const safeKey: z.ZodType<string> = z
  .string()
  .min(1)
  .max(128)
  .refine((key) => !isUnsafeKey(key), { message: "Unsafe object key" });

const scalar: z.ZodType<unknown> = z.union([
  z.string().max(MAX_JSON_STRING),
  z.number().finite(),
  z.boolean(),
  z.null(),
]);

function jsonValue(depth: number): z.ZodType<unknown> {
  if (depth <= 0) {
    return scalar;
  }
  const nested = jsonValue(depth - 1);
  return z.union([
    scalar,
    z.array(nested).max(MAX_JSON_ITEMS),
    z
      .record(safeKey, nested)
      .refine((value) => Object.keys(value).length <= MAX_JSON_ITEMS, {
        message: "Object too large",
      }),
  ]);
}

/** Bounded JSON object accepted as an MCP tool body. */
export const jsonObjectSchema: z.ZodType<Record<string, unknown>> = jsonValue(
  MAX_JSON_DEPTH
) as unknown as z.ZodType<Record<string, unknown>>;

/** Bounded JSON value accepted as an MCP tool body. */
export const jsonValueSchema: z.ZodType<unknown> = jsonValue(MAX_JSON_DEPTH);

/** One opaque, traversal-free path segment (connector id, consumer id, field id). */
export function segmentSchema(description: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_PATH_SEGMENT)
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), { message: "Control character" })
    .refine((value) => !isTraversalSegment(value), { message: "Path traversal rejected" })
    .describe(description);
}
