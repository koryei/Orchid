import { z } from "zod";
import { ENDPOINTS_BY_ID, PATH_PARAMS_BY_ID, SDK_ENDPOINTS, SUMMARY_BY_ID } from "./client";
import type { ElasticsearchServiceClient, RequestOptions, SDKResponse } from "./client";

/** Arguments accepted by a generated MCP tool. */
export interface ToolArgs {
  readonly pathParams?: Record<string, string>;
  readonly query?: Record<string, string | number | boolean | undefined>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
}

/** A semantic MCP tool backed by one OpenAPI operation. */
export interface MCPTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<ToolArgs>;
  readonly handler: (args: ToolArgs) => Promise<SDKResponse<unknown>>;
}

function buildSchema(operationId: string): z.ZodType<ToolArgs> {
  const pathParams = PATH_PARAMS_BY_ID.get(operationId) ?? [];
  const pathShape: Record<string, z.ZodString> = {};
  for (const name of pathParams) {
    pathShape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  const pathSchema =
    pathParams.length > 0
      ? z.object(pathShape).strict().describe("Path template parameters")
      : z.record(z.string()).optional().describe("Path template parameters");
  return z
    .object({
      pathParams: pathSchema,
      query: z
        .record(z.union([z.string(), z.number(), z.boolean()]))
        .optional()
        .describe("Query string parameters"),
      body: z.unknown().optional().describe("JSON request body"),
      headers: z.record(z.string()).optional().describe("Extra request headers"),
    })
    .strict() as unknown as z.ZodType<ToolArgs>;
}

/** Build the MCP tool for one operation, resolving the client at call time. */
export function createTool(
  resolveClient: () => ElasticsearchServiceClient,
  operationId: string
): MCPTool {
  const endpoint = ENDPOINTS_BY_ID.get(operationId);
  if (endpoint === undefined) {
    throw new Error(`unknown operationId ${operationId}`);
  }
  const summary = SUMMARY_BY_ID.get(operationId) ?? operationId;
  return {
    name: operationId,
    description: `${summary} (${endpoint.method} ${endpoint.path})`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: buildSchema(operationId),
    handler: (args: ToolArgs): Promise<SDKResponse<unknown>> => {
      const options: RequestOptions = {
        pathParams: args.pathParams,
        query: args.query,
        body: args.body,
        headers: args.headers,
      };
      return resolveClient().call<unknown>(endpoint, options);
    },
  };
}

/** Build every MCP tool for the API, one per OpenAPI operation. */
export function createTools(resolveClient: () => ElasticsearchServiceClient): MCPTool[] {
  return SDK_ENDPOINTS.map((endpoint) => createTool(resolveClient, endpoint.operationId));
}
