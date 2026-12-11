import { z } from "zod";
import { AdHybridHealthServiceClient, createClient } from "./client.js";
import { ENDPOINT_TABLE, pathParamNames } from "./endpoints/index.js";
import type { ApiResponse, HttpMethod, QueryValue } from "./types.js";

export interface McpServerInfo {
  name: string;
  version: string;
  description: string;
}

export const MCP_SERVER_INFO: McpServerInfo = {
  name: "adhybridhealthservice",
  version: "2014-01-01",
  description:
    "Semantic MCP server for Azure Active Directory Connect Health (ADHybridHealthService) 2014-01-01.",
};

export interface McpTool {
  name: string;
  description: string;
  method: HttpMethod;
  path: string;
  inputSchema: z.ZodObject<z.ZodRawShape>;
  handler: (input: unknown, client?: AdHybridHealthServiceClient) => Promise<ApiResponse<unknown>>;
}

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

function buildInputSchema(path: string): z.ZodObject<z.ZodRawShape> {
  const paramShape: Record<string, z.ZodString> = {};
  for (const name of pathParamNames(path)) {
    paramShape[name] = z.string().min(1).describe(`Path parameter "${name}".`);
  }
  const hasParams = Object.keys(paramShape).length > 0;
  const pathParamsSchema = z.object(paramShape);
  return z.object({
    pathParams: (hasParams ? pathParamsSchema : pathParamsSchema.optional()).describe(
      hasParams ? "Required path parameters of the operation." : "No path parameters are defined."
    ),
    query: z
      .record(queryValueSchema)
      .optional()
      .describe("Optional query string parameters, including api-version when overridden."),
    body: z.unknown().optional().describe("Optional JSON request body for write operations."),
  });
}

function buildTool(method: HttpMethod, path: string, operationId: string): McpTool {
  const inputSchema = buildInputSchema(path);
  return {
    name: operationId,
    description: `${method} ${path} - ADHybridHealthService operation ${operationId}.`,
    method,
    path,
    inputSchema,
    handler: async (input, client = createClient()) => {
      const parsed = inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        throw new Error(`invalid input for ${operationId}: ${parsed.error.message}`);
      }
      const data = parsed.data as Record<string, unknown>;
      const pathParams = (data.pathParams ?? {}) as Record<string, string | number>;
      const query = (data.query ?? {}) as Record<string, QueryValue | undefined>;
      const requestOptions = { pathParams, query, body: data.body };
      return client.request<unknown>(method, path, requestOptions);
    },
  };
}

/** Every MCP tool, one per OpenAPI operation, generated from the endpoint table. */
export const MCP_TOOLS: McpTool[] = ENDPOINT_TABLE.map(([method, path, operationId]) =>
  buildTool(method, path, operationId)
);

/** Looks up a tool by its MCP name (the OpenAPI operationId). */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Executes a tool by name, validating its input with the generated Zod schema. */
export async function callTool(
  name: string,
  input: unknown,
  client?: AdHybridHealthServiceClient
): Promise<ApiResponse<unknown>> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** JSON-schema-free tool listing suitable for an MCP tools/list response. */
export function listTools(): Array<{ name: string; description: string }> {
  return MCP_TOOLS.map((tool) => ({ name: tool.name, description: tool.description }));
}
