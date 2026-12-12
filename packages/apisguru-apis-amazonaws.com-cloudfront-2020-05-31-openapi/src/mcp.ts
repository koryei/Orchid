/**
 * Semantic MCP server for the Amazon CloudFront API (2020-05-31).
 *
 * Every OpenAPI operation becomes one MCP tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client. Tools are
 * derived from {@link SDK_OPERATIONS}, so the MCP surface can never drift from
 * the SDK surface.
 *
 * Hardening: identifiers are charset-restricted (no traversal, no CRLF), query
 * and header values are printable-ASCII and length bounded, JSON bodies are
 * depth-limited and reject prototype-pollution keys, and handler failures are
 * redacted before they can surface credentials.
 */
import { z } from "zod";
import {
  CloudFrontClient,
  SDK_OPERATIONS,
  checkSafeJson,
  redactSecrets,
  type JsonObject,
  type OperationSpec,
  type ParamValues,
} from "./client";

const MAX_ID_LENGTH = 128;
const MAX_QUERY_LENGTH = 512;
const MAX_HEADER_LENGTH = 512;
const MAX_BODY_DEPTH = 6;
const MAX_BODY_KEYS = 512;
const MAX_BODY_ARRAY = 256;
const MAX_BODY_STRING = 65536;

const PRINTABLE_ASCII = /^[\x20-\x7e]*$/;
const SAFE_SEGMENT = /^[A-Za-z0-9_.-]+$/;

const idSchema = z
  .string()
  .min(1)
  .max(MAX_ID_LENGTH)
  .regex(SAFE_SEGMENT)
  .refine((value) => value !== "." && value !== "..", "identifier may not be a relative segment")
  .describe("CloudFront resource identifier, e.g. E74FTE3AJFJ256A.");

const headerValueSchema = z
  .string()
  .min(1)
  .max(MAX_HEADER_LENGTH)
  .regex(PRINTABLE_ASCII)
  .describe("Header value; must be printable ASCII without CR/LF.");

const queryValueSchema = z
  .union([z.string().max(MAX_QUERY_LENGTH).regex(PRINTABLE_ASCII), z.number().finite(), z.boolean()])
  .describe("Query parameter value.");

/**
 * Builds a bounded JSON value schema.
 *
 * Depth is fixed at schema construction time so validation always terminates
 * in bounded time regardless of how deeply a hostile payload nests.
 */
function jsonValueAtDepth(depth: number): z.ZodType<unknown> {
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

const xmlBodySchema = bodyShape
  .and(rawJsonGuard)
  .describe("XML-shaped request payload serialized as a JSON object.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown, client?: CloudFrontClient) => Promise<unknown>;
}

let sharedClient: CloudFrontClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CloudFrontClient {
  if (sharedClient === null) {
    sharedClient = new CloudFrontClient();
  }
  return sharedClient;
}

/** Turns `GetDistribution2020_05_31` into a readable phrase: `Get Distribution`. */
function humanize(operationId: string): string {
  const cut = operationId.indexOf("2020_");
  const base = cut === -1 ? operationId : operationId.slice(0, cut);
  return base
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .trim();
}

function describeOperation(op: OperationSpec): string {
  const body = op.hasBody ? " Accepts a JSON request body." : "";
  const params = op.params.length > 0 ? ` Parameters: ${op.params.map((p) => `${p.name} (${p.in})`).join(", ")}.` : "";
  return `CloudFront ${humanize(op.operationId)} (${op.method} ${op.path}).${params}${body}`.trim();
}

function buildInputSchema(op: OperationSpec): z.ZodType<unknown> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of op.params) {
    let field: z.ZodTypeAny;
    if (param.in === "path") {
      field = idSchema;
    } else if (param.in === "header") {
      field = headerValueSchema;
    } else {
      field = queryValueSchema;
    }
    shape[param.name] = param.required ? field : field.optional();
  }
  if (op.hasBody) {
    shape.body = xmlBodySchema;
  }
  return z.object(shape).strict();
}

function collectParams(op: OperationSpec, input: Record<string, unknown>): ParamValues {
  const params: ParamValues = {};
  for (const param of op.params) {
    const value = input[param.name];
    if (value === undefined) continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      params[param.name] = value;
    }
  }
  return params;
}

function buildTool(op: OperationSpec): McpTool {
  const inputSchema = buildInputSchema(op);
  return {
    name: op.operationId,
    description: describeOperation(op),
    method: op.method,
    path: op.path,
    inputSchema,
    handler: async (input: unknown, client?: CloudFrontClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as Record<string, unknown>;
      try {
        return await (client ?? getSharedClient()).call({
          operationId: op.operationId,
          params: collectParams(op, parsed),
          body: op.hasBody ? parsed.body : undefined,
        });
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        throw new Error(redactSecrets(`${op.operationId} failed: ${detail}`));
      }
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: readonly McpTool[] = SDK_OPERATIONS.map(buildTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: CloudFrontClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodType<unknown> }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
