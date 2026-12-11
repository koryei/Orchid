/**
 * Semantic MCP (Model Context Protocol) server surface for the Mux API v1.
 *
 * One tool per route of the SDK route table. Every tool carries a strict Zod
 * `inputSchema` generated from the route's path parameters and an executable
 * `handler` wired to {@link MuxClient}.
 */
import { z } from "zod";
import { MuxClient, SDK_ENDPOINTS, type QueryValue } from "./client";

/** A single MCP tool exposing one Mux API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: MuxClient) => Promise<unknown>;
}

const id = (label: string): z.ZodString => z.string().min(1).max(255).describe(label);

const queryValue = z
  .union([z.string(), z.number(), z.boolean(), z.array(z.union([z.string(), z.number()]))])
  .describe("Query string parameter value");

const querySchema = z.record(z.string(), queryValue).optional().describe("Query string parameters");

const jsonBody = z.record(z.string(), z.unknown()).describe("JSON request body forwarded verbatim to the API");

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

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map((endpoint) => {
  const params = pathParams(endpoint.path);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of params) shape[paramName(param)] = id(`${param.replace(/_/g, " ").toLowerCase()} identifier`);
  const hasBody = endpoint.method === "POST" || endpoint.method === "PUT" || endpoint.method === "PATCH";
  if (hasBody) shape.body = jsonBody;
  if (endpoint.method === "GET") shape.query = querySchema;
  const inputSchema = z.object(shape).strict();
  return {
    name: toolName(endpoint.method, endpoint.path),
    description: `${endpoint.method} ${endpoint.path} on the Mux API v1.`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema,
    handler: async (args: unknown, client: MuxClient): Promise<unknown> => {
      const input = inputSchema.parse(args) as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      for (const param of params) pathParams[param] = String(input[paramName(param)] ?? "");
      const opts: { pathParams: Record<string, string>; query?: Record<string, QueryValue>; body?: unknown } = { pathParams };
      if (input.query !== undefined) opts.query = input.query as Record<string, QueryValue>;
      if (input.body !== undefined) opts.body = input.body;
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
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(args, client);
}
