/**
 * Semantic MCP (Model Context Protocol) server surface for the Clever-Cloud API.
 *
 * Every `(METHOD, path)` of the OpenAPI document becomes one tool: the strict
 * Zod `inputSchema` is generated from the path template placeholders and the
 * `handler` drives the generic SDK transport.
 */
import { z } from "zod";
import { CleverCloudClient, SDK_ENDPOINTS } from "./client";
import { pathParamNames } from "./endpoints/normalize";
import type { SdkEndpoint } from "./endpoints/types";

/** A single MCP tool exposing one API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: CleverCloudClient) => Promise<unknown>;
}

const QUERY_KEY = "query";
const BODY_KEY = "body";

const querySchema = z
  .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
  .describe("Query string parameters; undefined values are dropped")
  .optional();

const bodySchema = z.unknown().describe("JSON request body, serialized automatically").optional();

/** Human readable tool name, e.g. `GET /self/apps/{appId}` -> `get_self_apps_appId`. */
function toolName(endpoint: SdkEndpoint): string {
  const slug = endpoint.path
    .replace(/[{}]/g, "")
    .split(/[/.:]+/)
    .filter((segment) => segment.length > 0)
    .join("_");
  return `${endpoint.method.toLowerCase()}_${slug}`.replace(/[^A-Za-z0-9_]/g, "_");
}

/** Strict Zod object schema generated from a path template's placeholders. */
function inputSchemaFor(endpoint: SdkEndpoint): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(endpoint.path)) {
    shape[name] = z.string().min(1).max(512).describe(`Path parameter \`${name}\``);
  }
  shape[QUERY_KEY] = querySchema;
  shape[BODY_KEY] = bodySchema;
  return z.object(shape).strict();
}

function buildTool(endpoint: SdkEndpoint): McpTool {
  const schema = inputSchemaFor(endpoint);
  const paramNames = pathParamNames(endpoint.path);
  return {
    name: toolName(endpoint),
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId}) on the Clever-Cloud API`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: async (args: unknown, client: CleverCloudClient): Promise<unknown> => {
      const parsed = schema.parse(args) as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      for (const name of paramNames) {
        pathParams[name] = String(parsed[name] ?? "");
      }
      const query = parsed[QUERY_KEY] as Record<string, string | number | boolean> | undefined;
      const body = parsed[BODY_KEY];
      return client.request(endpoint.method, endpoint.path, { pathParams, query, body });
    },
  };
}

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 * Names are de-duplicated deterministically so the server surface is stable.
 */
export const MCP_TOOLS: readonly McpTool[] = (() => {
  const seen = new Map<string, number>();
  const tools: McpTool[] = [];
  for (const endpoint of SDK_ENDPOINTS) {
    const tool = buildTool(endpoint);
    const count = seen.get(tool.name) ?? 0;
    seen.set(tool.name, count + 1);
    tools.push(count === 0 ? tool : { ...tool, name: `${tool.name}_${count}` });
  }
  return tools;
})();

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: CleverCloudClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(args, client);
}
