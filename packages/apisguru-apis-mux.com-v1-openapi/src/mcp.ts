/**
 * Semantic MCP (Model Context Protocol) server surface for the Mux API v1.
 *
 * One tool per route of the SDK route table. Every tool carries a strict Zod
 * `inputSchema` generated from the route's path parameters and an executable
 * `handler` wired to {@link MuxClient}.
 *
 * Hostile arguments are neutralised before they reach the transport: schemas are
 * strict and bounded (see src/schemas.ts), prototype-polluting keys are refused,
 * and validation failures never echo argument values back (so credentials cannot
 * leak through error text).
 */
import { z } from "zod";
import { MuxClient, type QueryValue } from "./client";
import { SDK_ENDPOINTS } from "./endpoints";
import { assertSafeBody } from "./guard";
import { identifierSchema, jsonBodySchema, querySchema } from "./schemas";

/** A single MCP tool exposing one Mux API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: MuxClient) => Promise<unknown>;
}

/** `{ASSET_ID}` -> `asset_id` */
const paramName = (segment: string): string => segment.replace(/[{}]/g, "").toLowerCase();

/** Path parameter template names in the order they appear in the path. */
function pathParams(path: string): string[] {
  return path
    .split("/")
    .filter((segment) => segment.startsWith("{"))
    .map((segment) => segment.replace(/[{}]/g, ""));
}

const snake = (value: string): string => value.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

const singular = (value: string): string =>
  value.endsWith("ies") ? `${value.slice(0, -3)}y` : value.endsWith("s") && !value.endsWith("ss") ? value.slice(0, -1) : value;

const VERBS: Record<string, string> = { POST: "create", PUT: "update", PATCH: "update", DELETE: "delete" };

const NAMES = new Set<string>();

/** Deterministic, unique tool name derived from the method and path. */
function toolName(method: string, path: string): string {
  const segments = path
    .split("/")
    .filter(Boolean)
    .filter((segment) => segment !== "v1");
  if (segments.length > 1 && ["data", "video", "system"].includes(segments[0] ?? "")) segments.shift();
  const parts: string[] = [];
  for (const segment of segments) {
    if (segment.startsWith("{")) {
      if (parts.length > 0) parts[parts.length - 1] = singular(parts[parts.length - 1] ?? "");
      continue;
    }
    parts.push(snake(segment));
  }
  const isItem = (segments[segments.length - 1] ?? "").startsWith("{");
  const verb = method === "GET" ? (isItem ? "get" : "list") : (VERBS[method] ?? method.toLowerCase());
  if (!isItem && method !== "GET" && parts.length > 0) {
    parts[parts.length - 1] = singular(parts[parts.length - 1] ?? "");
  }
  const base = [verb, ...parts].join("_");
  let name = base;
  for (let n = 2; NAMES.has(name); n++) name = `${base}_${n}`;
  NAMES.add(name);
  return name;
}

/** Narrows validated query arguments to transport-safe primitives. */
function toQuery(value: unknown): Record<string, QueryValue> | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new Error("query must be an object");
  }
  const out: Record<string, QueryValue> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean") {
      out[key] = raw;
    } else if (Array.isArray(raw)) {
      out[key] = raw.map((item) => (typeof item === "number" ? item : String(item)));
    }
  }
  return out;
}

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map((endpoint) => {
  const params = pathParams(endpoint.path);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of params) shape[paramName(param)] = identifierSchema(`${param.replace(/_/g, " ").toLowerCase()} identifier`);
  const hasBody = endpoint.method === "POST" || endpoint.method === "PUT" || endpoint.method === "PATCH";
  if (hasBody) shape.body = jsonBodySchema;
  if (endpoint.method === "GET") shape.query = querySchema;
  const inputSchema = z.object(shape).strict();
  return {
    name: toolName(endpoint.method, endpoint.path),
    description: `${endpoint.method} ${endpoint.path} on the Mux API v1.`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema,
    handler: async (args: unknown, client: MuxClient): Promise<unknown> => {
      const parsed = inputSchema.safeParse(args);
      if (!parsed.success) {
        throw new Error(`Invalid arguments for ${endpoint.method} ${endpoint.path}`);
      }
      const input: Record<string, unknown> = parsed.data;
      const outParams: Record<string, string> = {};
      for (const param of params) outParams[param] = String(input[paramName(param)] ?? "");
      const opts: { pathParams: Record<string, string>; query?: Record<string, QueryValue>; body?: unknown } = {
        pathParams: outParams,
      };
      const query = toQuery(input.query);
      if (query !== undefined) opts.query = query;
      if (input.body !== undefined) {
        assertSafeBody(input.body);
        opts.body = input.body;
      }
      return client.request(endpoint.method, endpoint.path, opts);
    },
  };
});

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: MuxClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) throw new Error("Unknown MCP tool");
  return tool.handler(args, client);
}
