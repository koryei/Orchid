/**
 * Semantic MCP (Model Context Protocol) server surface for the bunq Public API.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link BunqClient}.
 */
import { z } from "zod";
import { BunqClient } from "./client";
import { SDK_ENDPOINTS, type SdkEndpoint } from "./endpoints";

/** A single MCP tool exposing one bunq API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: BunqClient) => Promise<unknown>;
}

/** Extracts the `{placeholder}` names from an OpenAPI path template. */
export function pathParamNames(pathTemplate: string): string[] {
  const names: string[] = [];
  for (const match of pathTemplate.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

const QUERY_VALUE = z.union([z.string(), z.number(), z.boolean()]);

const querySchema = z
  .record(z.string(), QUERY_VALUE)
  .optional()
  .describe("Query string parameters, for example count or older_id pagination filters");

const bodySchema = z
  .unknown()
  .optional()
  .describe("JSON request body matching the operation's OpenAPI request schema");

/** Sanitises an `operationId` into a stable snake_case tool name. */
function toolName(operationId: string, index: number): string {
  const cleaned = operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  const base = cleaned.length > 0 ? cleaned : `endpoint_${index}`;
  return base;
}

/** Builds one MCP tool from a manifest entry. */
function toolFor(endpoint: SdkEndpoint, index: number, used: Set<string>): McpTool {
  let name = toolName(endpoint.operationId, index);
  if (used.has(name)) {
    name = `${name}_${index}`;
  }
  used.add(name);
  const params = pathParamNames(endpoint.path);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of params) {
    shape[param] = z
      .union([z.string().min(1), z.number().int()])
      .describe(`Path parameter ${param} of ${endpoint.method} ${endpoint.path}`);
  }
  shape.query = querySchema;
  shape.body = bodySchema;
  const inputSchema = z.object(shape).strict();
  return {
    name,
    description: `${endpoint.method} ${endpoint.path} - bunq operation ${endpoint.operationId}.`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (args: unknown, client: BunqClient): Promise<unknown> => {
      const input = inputSchema.parse(args) as Record<string, unknown>;
      const pathParams: Record<string, string | number | boolean> = {};
      for (const param of params) {
        const value = input[param];
        if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
          pathParams[param] = value;
        }
      }
      const query = input.query as Record<string, string | number | boolean> | undefined;
      return client.request(endpoint.method, endpoint.path, {
        pathParams,
        query,
        body: input.body,
      });
    },
  };
}

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = (() => {
  const used = new Set<string>();
  return SDK_ENDPOINTS.map((endpoint, index) => toolFor(endpoint, index, used));
})();

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: BunqClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
