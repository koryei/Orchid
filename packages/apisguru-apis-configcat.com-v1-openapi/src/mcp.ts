/**
 * Semantic MCP (Model Context Protocol) server surface for the ConfigCat
 * Public Management API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link ConfigCatClient}.
 */
import { z } from "zod";
import { ConfigCatClient, SDK_ENDPOINTS, sanitizeJson } from "./client";
import { ENDPOINT_PARAMS } from "./params";
import type { EndpointParam } from "./params";
import { BODY_KINDS, TOOL_TEXT } from "./mcp-meta";

/** A single MCP tool exposing one management-API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ConfigCatClient) => Promise<unknown>;
}

/** Describes what kind of request body an operation accepts. */
export type BodyKind = "none" | "json" | "jsonArray" | "optionalJson";

/** Per-operation MCP metadata. */
export interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly body: BodyKind;
}

/** Longest string accepted for any single parameter. */
const MAX_PARAM_LENGTH = 1024;
/** Longest string accepted for a JSON body leaf. */
const MAX_LEAF_LENGTH = 8192;
/** Maximum number of entries accepted in a JSON array body. */
const MAX_ARRAY_ITEMS = 256;
/** Maximum nesting depth accepted in a JSON body. */
const MAX_DEPTH = 5;
/** Keys that could rewrite an object's prototype if assigned. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL = /[\u0000-\u001F\u007F]/;

const INTEGER_PARAMS = new Set(["settingId", "permissionGroupId", "tagId"]);

/** Scans the raw (unparsed) payload, where `__proto__` is still an own key. */
function hasPollutingKey(value: unknown, depth = 0): boolean {
  if (depth > MAX_DEPTH + 1 || value === null || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some((item) => hasPollutingKey(item, depth + 1));
  return Object.entries(value as Record<string, unknown>).some(
    ([key, item]) => FORBIDDEN_KEYS.has(key) || hasPollutingKey(item, depth + 1)
  );
}

/** Rejects prototype-polluting payloads before the structural schema runs. */
function rawGuard(schema: z.ZodTypeAny): z.ZodTypeAny {
  return z
    .unknown()
    .superRefine((raw, ctx) => {
      if (hasPollutingKey(raw)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "prototype-polluting key in body" });
      }
    })
    .pipe(schema);
}

/** Bounded, prototype-safe JSON value schema; depth limits stop deep-nesting DoS. */
function boundedJson(depth: number): z.ZodTypeAny {
  const leaf = z.union([z.string().max(MAX_LEAF_LENGTH), z.number(), z.boolean(), z.null()]);
  if (depth <= 0) return leaf;
  const inner = boundedJson(depth - 1);
  return z.union([leaf, z.array(inner).max(MAX_ARRAY_ITEMS), z.record(z.string().max(MAX_PARAM_LENGTH), inner)]);
}

const BODY_SCHEMAS: Readonly<Record<BodyKind, z.ZodTypeAny | undefined>> = {
  none: undefined,
  json: rawGuard(z.record(z.string().max(MAX_PARAM_LENGTH), boundedJson(MAX_DEPTH))),
  jsonArray: rawGuard(z.array(boundedJson(MAX_DEPTH)).max(MAX_ARRAY_ITEMS)),
  optionalJson: rawGuard(z.record(z.string().max(MAX_PARAM_LENGTH), boundedJson(MAX_DEPTH))).optional(),
};

function paramSchema(param: EndpointParam): z.ZodTypeAny {
  const base: z.ZodTypeAny = INTEGER_PARAMS.has(param.name)
    ? z.number().int()
    : z
        .string()
        .min(1)
        .max(MAX_PARAM_LENGTH)
        .refine((value) => !CONTROL.test(value), "must not contain control characters");
  return param.required ? base : base.optional();
}

function buildSchema(params: readonly EndpointParam[], body: BodyKind): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of params) shape[param.name] = paramSchema(param);
  const bodyPart = BODY_SCHEMAS[body];
  if (bodyPart) shape["body"] = bodyPart;
  return z.object(shape).strict();
}

function slugToSnake(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function collect(
  input: Record<string, unknown>,
  params: readonly EndpointParam[],
  location: EndpointParam["in"]
): Record<string, string | number | boolean> | undefined {
  const out: Record<string, string | number | boolean> = {};
  for (const param of params) {
    if (param.in !== location) continue;
    const value = input[param.name];
    if (value === undefined) continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[param.name] = value;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function makeTool(method: string, path: string, text: readonly [string, string], body: BodyKind): McpTool {
  const params = ENDPOINT_PARAMS[`${method} ${path}`] ?? [];
  const inputSchema = buildSchema(params, body);
  return {
    name: text[0],
    description: text[1],
    method,
    path,
    inputSchema,
    handler: async (args: unknown, client: ConfigCatClient): Promise<unknown> => {
      const input = inputSchema.parse(args) as Record<string, unknown>;
      const headerValues = collect(input, params, "header");
      const headers: Record<string, string> | undefined = headerValues
        ? Object.fromEntries(Object.entries(headerValues).map(([key, value]) => [key, String(value)]))
        : undefined;
      const rawBody = input["body"];
      return client.request<unknown>(method, path, {
        pathParams: collect(input, params, "path"),
        query: collect(input, params, "query"),
        headers,
        body: rawBody === undefined ? undefined : sanitizeJson(rawBody),
      });
    },
  };
}

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map((endpoint) => {
  const key = `${endpoint.method} ${endpoint.path}`;
  const text = TOOL_TEXT[key] ?? [
    slugToSnake(`${endpoint.method}_${endpoint.path}`),
    `${endpoint.method} ${endpoint.path}`,
  ];
  return makeTool(endpoint.method, endpoint.path, text, BODY_KINDS[key] ?? "optionalJson");
});

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: ConfigCatClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
