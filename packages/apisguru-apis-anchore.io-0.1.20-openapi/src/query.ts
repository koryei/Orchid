/**
 * Query-string parameters accepted by an MCP tool.
 *
 * The OpenAPI document declares dozens of query parameters per operation, so
 * the shape is validated generically: keys are bounded and control-free, and
 * values must be a scalar or a list of scalars (arrays are comma-joined by the
 * SDK, matching OpenAPI `form`/`explode=false`).
 */
import { z } from "zod";

const scalar = z.union([z.string(), z.number(), z.boolean()]);

/** Key of one query parameter: bounded and free of control characters. */
const key = z
  .string()
  .min(1)
  .max(256)
  .refine((value) => !/[\r\n\u0000-\u001f\u007f]/.test(value), {
    message: "Query parameter name contains unsafe characters",
  });

/** Value of one query parameter. */
const value = z.union([scalar, z.array(scalar).min(1)]);

/** Strict query-parameter record used by every MCP tool schema. */
export const querySchema = z.record(key, value).describe("Query string parameters");
