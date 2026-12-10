/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure App
 * Service Web Apps API (2019-08-01).
 *
 * Every OpenAPI operation is exposed exactly once as a tool with a strict Zod
 * `inputSchema` and an executable `handler` wired to {@link WebAppsClient}.
 */
import { z } from "zod";
import { WebAppsClient } from "./client";
import { ENDPOINTS } from "./endpoints";
import type { EndpointSpec } from "./endpoints";
import { OPERATION_META } from "./operations";
import type { OperationMeta, QueryParamType } from "./operations";

export type { OperationMeta, QueryParamType };

/** A single MCP tool exposing one OpenAPI operation. */
export interface McpTool {
  /** Unique tool name derived from the operation id. */
  readonly name: string;
  /** Human readable tool description. */
  readonly description: string;
  /** Upper-case HTTP method of the underlying operation. */
  readonly method: string;
  /** Path template of the underlying operation. */
  readonly path: string;
  /** Strict Zod schema validating the tool arguments. */
  readonly inputSchema: z.ZodTypeAny;
  /** Executes the operation against a client. */
  readonly handler: (args: unknown, client: WebAppsClient) => Promise<unknown>;
}

/** Path parameter names of a path template, in declaration order. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Converts an operation id such as `WebApps_GetMSDeployStatus` into `web_apps_get_ms_deploy_status`. */
export function toolName(operationId: string): string {
  const snake = operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
  return snake.replace(/_+/g, "_").replace(/^_|_$/g, "");
}

function querySchema(type: QueryParamType): z.ZodTypeAny {
  if (type === "boolean") return z.boolean();
  if (type === "number") return z.number();
  return z.string();
}

/** Builds the strict input schema of one operation. */
function buildInputSchema(template: string, meta: OperationMeta): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(template)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  for (const [name, type] of meta.query) {
    shape[name] = querySchema(type).optional().describe(`Query parameter ${name}`);
  }
  if (meta.body) {
    shape["body"] = z.unknown().describe("JSON request body");
  }
  return z.object(shape).strict();
}

/** Runs one operation from validated tool arguments. */
async function runOperation(
  endpoint: EndpointSpec,
  meta: OperationMeta,
  args: Record<string, unknown>,
  client: WebAppsClient
): Promise<unknown> {
  const pathParams: Record<string, string> = {};
  for (const name of pathParamNames(endpoint.path)) {
    pathParams[name] = String(args[name]);
  }
  const query: Record<string, string | number | boolean> = {};
  for (const [name] of meta.query) {
    const value = args[name];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[name] = value;
    }
  }
  const body = meta.body ? args["body"] : undefined;
  const response = await client.send(endpoint.operationId, { pathParams, query, body });
  return response.data;
}

/** Builds one tool definition for an operation. */
function defineTool(name: string, endpoint: EndpointSpec): McpTool {
  const meta: OperationMeta = OPERATION_META[endpoint.operationId] ?? {
    query: [],
    body: false,
    summary: `${endpoint.method} ${endpoint.path}`,
  };
  const inputSchema = buildInputSchema(endpoint.path, meta);
  const pathNames = pathParamNames(endpoint.path).join(", ");
  const description = `${meta.summary} [${endpoint.method} ${endpoint.path}]${
    pathNames ? ` Path parameters: ${pathNames}.` : ""
  }`;
  return {
    name,
    description,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema,
    handler: (args: unknown, client: WebAppsClient): Promise<unknown> => {
      const parsed = inputSchema.parse(args);
      const record = typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : {};
      return runOperation(endpoint, meta, record, client);
    },
  };
}

/** Builds every tool, suffixing duplicate names so each one stays unique. */
function buildTools(): McpTool[] {
  const used = new Map<string, number>();
  return ENDPOINTS.map((endpoint) => {
    const base = toolName(endpoint.operationId);
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    return defineTool(seen === 0 ? base : `${base}_${seen + 1}`, endpoint);
  });
}

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = buildTools();

/** Tools indexed by name. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/** Tool descriptors safe to hand to a model. */
export function listTools(): readonly { name: string; description: string; method: string; path: string }[] {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
  }));
}

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: WebAppsClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
