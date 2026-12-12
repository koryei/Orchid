/**
 * Zod input schemas of the CloudFront MCP tools, generated from the endpoint
 * table.
 *
 * Each documented parameter name maps to one bounded schema, so the tool
 * surface is derived from the same rows that drive the SDK instead of being
 * typed out operation by operation.
 */
import { z } from "zod";
import { hasBody, pathParamNames, type QueryPlan } from "./dispatch";

const MAX_ID_LENGTH = 128;
const MAX_MARKER_LENGTH = 512;
const MAX_ETAG_LENGTH = 128;
const MAX_ARN_LENGTH = 2048;
const MAX_BODY_DEPTH = 6;
const MAX_BODY_KEYS = 512;
const MAX_BODY_ARRAY = 256;
const MAX_BODY_STRING = 65536;

const PRINTABLE_ASCII = /^[\x20-\x7e]*$/;
const SAFE_SEGMENT = /^[A-Za-z0-9_.-]+$/;

const segment = (label: string): z.ZodTypeAny =>
  z
    .string()
    .min(1)
    .max(MAX_ID_LENGTH)
    .regex(SAFE_SEGMENT)
    .refine((value) => value !== "." && value !== "..", `${label} may not be a relative segment`)
    .describe(`CloudFront ${label}, e.g. E74FTE3AJFJ256A.`);

/** Schema of one documented parameter, looked up by its name. */
const PARAM_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  Id: segment("resource identifier"),
  DistributionId: segment("distribution identifier"),
  WebACLId: segment("web ACL identifier"),
  Marker: z
    .string()
    .max(MAX_MARKER_LENGTH)
    .regex(PRINTABLE_ASCII)
    .describe("Pagination marker from a previous response's NextMarker."),
  MaxItems: z
    .string()
    .regex(/^[0-9]{1,4}$/)
    .describe("Maximum number of items to return in the response body."),
  "If-Match": z
    .string()
    .min(1)
    .max(MAX_ETAG_LENGTH)
    .regex(PRINTABLE_ASCII)
    .describe("ETag value from a previous GET or PUT request, e.g. E2QWRUHAPOMQZL."),
  Resource: z
    .string()
    .max(MAX_ARN_LENGTH)
    .regex(/^arn:aws(-cn)?:cloudfront::[0-9]+:[A-Za-z0-9/_.:-]+$/)
    .describe("ARN of a CloudFront resource, e.g. arn:aws:cloudfront::123456789012:distribution/ABCD."),
};

/** Schema of one documented parameter name. */
export function paramSchema(name: string): z.ZodTypeAny {
  const schema = PARAM_SCHEMAS[name];
  if (schema === undefined) {
    throw new Error(`Unknown parameter: ${name}`);
  }
  return schema;
}

/**
 * Builds a bounded JSON value schema.
 *
 * Depth is fixed at construction time so validation always terminates in
 * bounded time regardless of how deeply a hostile payload nests.
 */
function jsonValueAtDepth(depth: number): z.ZodType<unknown> {
  const scalar = z.union([z.string().max(MAX_BODY_STRING), z.number().finite(), z.boolean(), z.null()]);
  if (depth <= 0) return scalar;
  return z.union([
    scalar,
    z.array(jsonValueAtDepth(depth - 1)).max(MAX_BODY_ARRAY),
    z.record(z.string().max(MAX_ID_LENGTH), jsonValueAtDepth(depth - 1)),
  ]);
}

const jsonValueSchema = jsonValueAtDepth(MAX_BODY_DEPTH);

/** Inspects a raw payload for prototype-pollution and DoS shapes. */
export interface RawGuard {
  check(value: unknown): string | null;
}

const bodyShape = z
  .record(z.string().max(MAX_ID_LENGTH), jsonValueSchema)
  .superRefine((value, ctx) => {
    if (Object.keys(value).length > MAX_BODY_KEYS) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "payload has too many top-level keys" });
    }
  });

/** JSON body schema of a write operation, hardened against pollution payloads. */
export function bodySchema(guard: RawGuard, description: string): z.ZodTypeAny {
  const rawGuard = z.unknown().superRefine((value, ctx) => {
    const problem = guard.check(value);
    if (problem !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
    }
  });
  return bodyShape.and(rawGuard).describe(description);
}

/** Object schema of one operation: path params required, query params optional. */
export function operationSchema(
  method: string,
  path: string,
  plan: QueryPlan,
  guard: RawGuard,
  bodyDescription: string
): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = paramSchema(name);
  }
  if (hasBody(method)) {
    shape.body = bodySchema(guard, bodyDescription);
  }
  for (const name of plan.fromInput) {
    shape[name] = paramSchema(name).optional();
  }
  if (method === "PUT" || method === "DELETE") {
    shape["If-Match"] = paramSchema("If-Match").optional();
  }
  return z.object(shape);
}
