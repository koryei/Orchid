/**
 * Semantic MCP (Model Context Protocol) server surface for the App Store
 * Connect API 1.4.1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link AppStoreConnectClient}.
 */
import { z } from "zod";
import { AppStoreConnectClient, SDK_ENDPOINTS } from "./client";
import type { RequestOptions, SdkEndpoint } from "./client";

/** A single MCP tool exposing one App Store Connect operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: AppStoreConnectClient) => Promise<unknown>;
}

const PATH_PARAM_RE = /\{([^}]+)\}/g;

/** Extracts the `{placeholder}` names of a path template, in order. */
export function pathParamNames(pathTemplate: string): string[] {
  const names: string[] = [];
  for (const match of pathTemplate.matchAll(PATH_PARAM_RE)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** `operationId` to a stable, unique MCP tool name. */
export function toolName(operationId: string): string {
  const base = operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").toLowerCase();
  return base.length > 0 ? base : "operation";
}

const queryValue = z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]);

function buildTool(endpoint: SdkEndpoint): McpTool {
  const params = pathParamNames(endpoint.path);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of params) {
    shape[param] = z.string().min(1).max(256).describe(`Path parameter \`${param}\``);
  }
  shape.query = z
    .record(z.string(), queryValue)
    .optional()
    .describe("Query parameters, e.g. `{ \"limit\": 200 }` or `{ \"filter[platforms]\": [\"IOS\"] }`");
  shape.body = z.unknown().optional().describe("JSON request body, when the operation accepts one");

  const inputSchema = z.object(shape).strict();

  return {
    name: toolName(endpoint.operationId),
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema,
    handler: async (args: unknown, client: AppStoreConnectClient): Promise<unknown> => {
      const input = inputSchema.parse(args) as {
        query?: Record<string, string | number | boolean | string[]>;
        body?: unknown;
        [key: string]: unknown;
      };
      const pathParams: Record<string, string> = {};
      for (const param of params) {
        pathParams[param] = String(input[param]);
      }
      const opts: RequestOptions = { pathParams };
      if (input.query !== undefined) {
        opts.query = input.query;
      }
      if (input.body !== undefined) {
        opts.body = input.body;
      }
      return client.call<unknown>(endpoint.operationId, opts);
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
  client: AppStoreConnectClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
