/**
 * Semantic MCP server for the Azure API Management resource manager.
 *
 * Every OpenAPI operation becomes one MCP tool. Tool names, descriptions and
 * Zod input schemas are derived from the endpoint catalogue, so coverage is
 * always 100% and the schemas stay in sync with the SDK.
 */
import { z } from "zod";
import { API_VERSION } from "./endpoints/types";
import { SDK_ENDPOINTS, pathParamsOf } from "./endpoints";
import { ApiManagementClient, type ClientConfig, type RequestOptions } from "./client";

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<RequestOptions>;
  readonly handler: (input: RequestOptions) => Promise<unknown>;
}

const QUERY_NAMES = ["$filter", "$top", "$skip", "tags", "expandApiVersionSet", "deleteRevisions", "format", "export"];

/** Build the Zod input schema for one path template. */
export function schemaFor(path: string): z.ZodType<RequestOptions> {
  const shape: { [key: string]: z.ZodTypeAny } = {};
  const params = pathParamsOf(path);
  if (params.length > 0) {
    const pathShape: { [key: string]: z.ZodTypeAny } = {};
    for (const name of params) pathShape[name] = z.string().min(1).optional();
    shape.pathParams = z.object(pathShape).strict().optional();
  }
  const queryShape: { [key: string]: z.ZodTypeAny } = {};
  for (const name of QUERY_NAMES) queryShape[name] = z.union([z.string(), z.number(), z.boolean()]).optional();
  shape.query = z.object(queryShape).strict().optional();
  shape.body = z.unknown().optional();
  shape.headers = z.record(z.string()).optional();
  return z.object(shape).strict() as unknown as z.ZodType<RequestOptions>;
}

/** Human readable tool name, e.g. `api_get` for `Api_Get`. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .toLowerCase();
}

function describe(operationId: string, method: string, path: string): string {
  return `${method} ${path} (${operationId}) on Azure API Management ${API_VERSION}`;
}

/** Create the MCP tool list bound to a client instance. */
export function createMcpTools(client: ApiManagementClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const inputSchema = schemaFor(endpoint.path);
    return {
      name: toolName(endpoint.operationId),
      description: describe(endpoint.operationId, endpoint.method, endpoint.path),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: RequestOptions): Promise<unknown> => {
        if (!inputSchema.safeParse(input).success) throw new Error(`Invalid input for ${endpoint.operationId}`);
        return client.request(endpoint.method, endpoint.path, input);
      },
    };
  });
}

/** Tools bound to a default client, ready to be served by an MCP transport. */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApiManagementClient());

export { ApiManagementClient, type ClientConfig };
