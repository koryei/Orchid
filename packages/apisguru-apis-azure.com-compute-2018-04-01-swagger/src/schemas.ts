/**
 * Hardened Zod schemas for the semantic MCP tools.
 *
 * Schemas are generated from each OpenAPI path template, so every tool gets
 * real path-parameter validation without hand writing 95 schemas. All bounds
 * exist to stop oversized payloads, deep nesting and injection vectors.
 */
import { z } from "zod";
import type { EndpointSpec } from "./client";
import {
  MAX_PARAMETER_LENGTH,
  MAX_SCALAR_LENGTH,
  assertSafeKey,
  safePathParameter,
  sanitizePayload,
} from "./security";

/** Path parameter names contained in an OpenAPI path template. */
export function pathParameterNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Convert an OpenAPI operationId into a snake_case MCP tool name. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

/** Human readable description of one tool. */
export function toolDescription(endpoint: EndpointSpec): string {
  return `Azure Compute ${endpoint.operationId}: ${endpoint.method} ${endpoint.path}. Returns the JSON response of the operation.`;
}

function hasRequestBody(method: string): boolean {
  return method !== "GET" && method !== "DELETE" && method !== "HEAD";
}

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

function isSafePathParameter(name: string, value: string): boolean {
  try {
    safePathParameter(name, value);
    return true;
  } catch {
    return false;
  }
}

function pathParameterSchema(name: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(MAX_PARAMETER_LENGTH)
    .refine((value) => isSafePathParameter(name, value), {
      message: `Path parameter ${name} must not contain traversal sequences or control characters`,
    })
    .describe(`Path parameter ${name}`);
}

const queryKeySchema = z
  .string()
  .min(1)
  .max(MAX_PARAMETER_LENGTH)
  .refine(
    (key) => {
      if (CONTROL_CHARS.test(key)) return false;
      try {
        assertSafeKey(key);
        return true;
      } catch {
        return false;
      }
    },
    { message: "Query parameter names must be plain keys without control characters" }
  );

const queryValueSchema = z.union([
  z
    .string()
    .max(MAX_SCALAR_LENGTH)
    .refine((value) => !CONTROL_CHARS.test(value), {
      message: "Query parameter values must not contain control characters",
    }),
  z.number(),
  z.boolean(),
]);

const MAX_QUERY_PARAMS = 64;

const querySchema = z
  .record(queryKeySchema, queryValueSchema)
  .refine((query) => Object.keys(query).length <= MAX_QUERY_PARAMS, {
    message: `At most ${MAX_QUERY_PARAMS} query parameters are accepted`,
  })
  .optional()
  .describe("Query string parameters, e.g. api-version, $expand, $top");

const bodySchema = z
  .unknown()
  .optional()
  .superRefine((value, ctx) => {
    if (value === undefined) return;
    try {
      sanitizePayload(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "Unsafe request body",
      });
    }
  })
  .describe("JSON request body");

const signalSchema = z
  .custom<AbortSignal>((value) => value !== null && typeof value === "object")
  .optional()
  .describe("Optional AbortSignal forwarded to the HTTP request");

/** Build the strict input schema of one MCP tool from its path template. */
export function buildInputSchema(template: string, method: string): z.ZodTypeAny {
  const pathShape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParameterNames(template)) {
    pathShape[name] = pathParameterSchema(name);
  }
  return z
    .object({
      path: z.object(pathShape).strict().describe("Path parameters of the operation"),
      query: querySchema,
      body: hasRequestBody(method) ? bodySchema : z.never().optional(),
      signal: signalSchema,
    })
    .strict();
}
