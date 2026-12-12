/**
 * Zod field builders of the MCP surface, split out of ./mcp-kit so each module
 * stays short. Every builder either narrows a string to a single bounded line
 * or proves a JSON value is bounded and prototype-free.
 */
import { z } from "zod";
import { isBoundedJson, isSafePathValue, type McpLimits } from "./mcp-kit";

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** A single-line, bounded string with no control characters. */
export function boundedString(max: number, min = 0): z.ZodTypeAny {
  return z
    .string()
    .min(min)
    .max(max)
    .refine((value) => !CONTROL_CHARS.test(value), "Control characters are not allowed");
}

/** A path segment that can never leave its own segment. */
export function pathParamSchema(label: string, max: number, min = 0): z.ZodTypeAny {
  return z
    .string()
    .min(min)
    .max(max)
    .refine((value) => isSafePathValue(value), `Unsafe ${label}`);
}

/** A bounded, prototype-free JSON object. */
export function jsonObjectSchema(limits: McpLimits): z.ZodTypeAny {
  return z
    .record(z.string(), z.unknown())
    .refine((value) => isBoundedJson(value, 0, limits), "Unsafe or oversized JSON object");
}
