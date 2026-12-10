/**
 * Semantic MCP (Model Context Protocol) server surface for the Service Fabric
 * Client APIs 6.2.0.9.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link ServiceFabricClient}.
 */
import { z } from "zod";
import { SDK_ENDPOINTS, ServiceFabricClient } from "./client";
import type { RequestOptions, SdkEndpoint } from "./client";

/** A single MCP tool exposing one Service Fabric operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ServiceFabricClient) => Promise<unknown>;
}

/** Query values accepted by every tool. */
const queryValue = z.union([z.string(), z.number(), z.boolean()]);

/** Extracts the `{placeholder}` names of a path template, in order. */
export function pathParamNames(pathTemplate: string): string[] {
  return [...pathTemplate.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}

/** Converts an operationId (`GetClusterHealthUsingPolicy`) into `get_cluster_health_using_policy`. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

/** Builds the strict input schema for one endpoint. */
export function schemaFor(endpoint: SdkEndpoint): z.ZodTypeAny {
  const params = pathParamNames(endpoint.path);
  const shape: Record<string, z.ZodTypeAny> = {};
  if (params.length > 0) {
    const pathShape: Record<string, z.ZodTypeAny> = {};
    for (const name of params) {
      pathShape[name] = z.string().min(1).describe(`Path parameter ${name}`);
    }
    shape.pathParams = z.object(pathShape).strict();
  }
  shape.query = z.record(z.string(), queryValue).optional();
  shape.body = z.unknown().optional();
  shape.apiVersion = z.string().min(1).optional();
  return z.object(shape).strict();
}

function buildTool(endpoint: SdkEndpoint): McpTool {
  const schema = schemaFor(endpoint);
  return {
    name: toolName(endpoint.operationId),
    description: `Service Fabric "${endpoint.operationId}" operation (${endpoint.method} ${endpoint.path}).`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: schema,
    handler: (args: unknown, client: ServiceFabricClient): Promise<unknown> => {
      const input = schema.parse(args) as {
        pathParams?: Record<string, string>;
        query?: Record<string, string | number | boolean>;
        body?: unknown;
        apiVersion?: string;
      };
      const opts: RequestOptions = {};
      if (input.pathParams) opts.pathParams = input.pathParams;
      if (input.query) opts.query = input.query;
      if (input.body !== undefined) opts.body = input.body;
      if (input.apiVersion) opts.apiVersion = input.apiVersion;
      return client.invoke(endpoint.operationId, opts);
    },
  };
}

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map(buildTool);

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: ServiceFabricClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
