/**
 * Semantic MCP (Model Context Protocol) surface for the Vertex AI API v1beta1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` (generated from the path template) and an executable
 * `handler` wired to {@link AiplatformClient}.
 */
import { z } from "zod";
import { AiplatformClient } from "./client";
import { ENDPOINTS, pathParamNames } from "./endpoints/index";

/** A single MCP tool exposing one Vertex AI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: AiplatformClient) => Promise<unknown>;
}

/** Arguments a validated MCP tool hands to the SDK. */
export interface ToolArgs {
  readonly pathParams: Record<string, string>;
  readonly query: Record<string, string | number | boolean | undefined>;
  readonly body: unknown;
}

const COMMON_QUERY_FIELDS = [
  "$.xgafv",
  "access_token",
  "alt",
  "callback",
  "fields",
  "key",
  "oauth_token",
  "prettyPrint",
  "quotaUser",
  "uploadType",
  "upload_protocol",
] as const;

/** Turns an OpenAPI operation id into a stable, schema-safe tool name. */
export function toolName(operationId: string): string {
  return operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

/**
 * Builds the strict input schema of one endpoint: one required string per path
 * placeholder, optional common Google query parameters, and an optional JSON
 * request body.
 */
export function buildInputSchema(pathTemplate: string): z.ZodType<ToolArgs, z.ZodTypeDef, unknown> {
  const shape: Record<string, z.ZodTypeAny> = {};
  const names = pathParamNames(pathTemplate);
  for (const name of names) {
    shape[name] = z.string().min(1).describe(`Path parameter \`${name}\``);
  }
  const queryShape: Record<string, z.ZodTypeAny> = {};
  for (const field of COMMON_QUERY_FIELDS) {
    queryShape[field] = z.union([z.string(), z.number(), z.boolean()]).optional();
  }
  shape.query = z.object(queryShape).strict().optional().describe("Optional Google API query parameters");
  shape.body = z.unknown().optional().describe("JSON request body, when the operation accepts one");

  return z.object(shape).strict().transform((input: Record<string, unknown>): ToolArgs => {
    const pathParams: Record<string, string> = {};
    for (const key of names) {
      pathParams[key] = String(input[key]);
    }
    const query = (input.query ?? {}) as Record<string, string | number | boolean | undefined>;
    return { pathParams, query, body: input.body };
  }) as unknown as z.ZodType<ToolArgs, z.ZodTypeDef, unknown>;
}

/** One MCP tool per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = ENDPOINTS.map((endpoint) => {
  const inputSchema = buildInputSchema(endpoint.path);
  return {
    name: toolName(endpoint.operationId),
    description: `Vertex AI API: ${endpoint.method} ${endpoint.path} (${endpoint.operationId}).`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (args: unknown, client: AiplatformClient): Promise<unknown> => {
      const parsed = inputSchema.parse(args);
      return client.request(endpoint.method, endpoint.path, {
        pathParams: parsed.pathParams,
        query: parsed.query,
        body: parsed.body,
      });
    },
  };
});

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: AiplatformClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
