/**
 * Zod input schemas of the CloudFront MCP tools, generated from the endpoint
 * table: every documented parameter maps to one bounded schema, so the tool
 * surface is derived from the same rows that drive the SDK.
 */
import { z } from "zod";
import { checkSafeJson } from "./hardening";
import type { OperationSpec, ParamSpec } from "./types";

const MAX_ID_LENGTH = 128;
const MAX_QUERY_LENGTH = 512;
const MAX_HEADER_LENGTH = 512;
const MAX_BODY_DEPTH = 6;
const MAX_BODY_KEYS = 512;
const MAX_BODY_ARRAY = 256;
const MAX_BODY_STRING = 65536;

const PRINTABLE_ASCII = /^[\x20-\x7e]*$/;
const SAFE_SEGMENT = /^[A-Za-z0-9_.-]+$/;

/** Schema of a path identifier: charset restricted, never a relative segment. */
export const idSchema = z
  .string()
  .min(1)
  .max(MAX_ID_LENGTH)
  .regex(SAFE_SEGMENT)
  .refine((value) => value !== "." && value !== "..", "identifier may not be a relative segment")
  .describe("CloudFront resource identifier, e.g. E74FTE3AJFJ256A.");

/** Schema of a header value: printable ASCII, no CR/LF. */
export const headerValueSchema = z
  .string()
  .min(1)
  .max(MAX_HEADER_LENGTH)
  .regex(PRINTABLE_ASCII)
  .describe("Header value; must be printable ASCII without CR/LF.");

/** Schema of a query value. */
export const queryValueSchema = z
  .union([z.string().max(MAX_QUERY_LENGTH).regex(PRINTABLE_ASCII), z.number().finite(), z.boolean()])
  .describe("Query parameter value.");

/**
 * Builds a bounded JSON value schema.
 *
 * Depth is fixed at schema construction time so validation always terminates
 * in bounded time regardless of how deeply a hostile payload nests.
 */
export function jsonValueAtDepth(depth: number): z.ZodType<unknown> {
  const scalar = z.union([
    z.string().max(MAX_BODY_STRING),
    z.number().finite(),
    z.boolean(),
    z.null(),
  ]);
  if (depth <= 0) return scalar;
  return z.union([
    scalar,
    z.array(jsonValueAtDepth(depth - 1)).max(MAX_BODY_ARRAY),
    z.record(z.string().max(MAX_ID_LENGTH), jsonValueAtDepth(depth - 1)),
  ]);
}

const jsonValueSchema = jsonValueAtDepth(MAX_BODY_DEPTH);

/**
 * Guard that inspects the raw input.
 *
 * Object rebuilding inside Zod would turn a `__proto__` key into a prototype
 * assignment before refinement could see it, so the guard runs on the
 * untouched input through an intersection with `z.unknown()`.
 */
const rawJsonGuard = z.unknown().superRefine((value, ctx) => {
  const problem = checkSafeJson(value);
  if (problem !== null) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
  }
});

const bodyShape = z
  .record(z.string().max(MAX_ID_LENGTH), jsonValueSchema)
  .superRefine((value, ctx) => {
    if (Object.keys(value).length > MAX_BODY_KEYS) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "payload has too many top-level keys" });
    }
  });

/** JSON body schema of a write operation, hardened against pollution payloads. */
export const xmlBodySchema = bodyShape
  .and(rawJsonGuard)
  .describe("XML-shaped request payload serialized as a JSON object.");

/** Schema of one declared parameter, by where the parameter is carried. */
export function paramSchema(param: ParamSpec): z.ZodTypeAny {
  if (param.in === "path") return idSchema;
  if (param.in === "header") return headerValueSchema;
  return queryValueSchema;
}

/** Object schema of one operation: required fields stay required. */
export function buildInputSchema(op: OperationSpec): z.ZodType<unknown> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of op.params) {
    const field = paramSchema(param);
    shape[param.name] = param.required ? field : field.optional();
  }
  if (op.hasBody) {
    shape.body = xmlBodySchema;
  }
  return z.object(shape).strict();
}
