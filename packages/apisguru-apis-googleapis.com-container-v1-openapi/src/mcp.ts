/**
 * Semantic MCP (Model Context Protocol) server surface for the Kubernetes
 * Engine API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` (generated from the path template) and an executable
 * `handler` wired to {@link ContainerClient}.
 */
import { z } from "zod";
import { ContainerClient } from "./client";
import { ENDPOINTS } from "./endpoints/index";

/** A single MCP tool exposing one Kubernetes Engine operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ContainerClient) => Promise<unknown>;
}

/** Arguments a validated MCP tool hands to the SDK. */
interface ToolArgs {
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
function toolName(operationId: string): string {
  return operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

/**
 * Builds the strict input schema of one endpoint: one required string per path
 * placeholder, optional common Google query parameters, and an optional JSON
 * request body.
 */
function buildInputSchema(pathTemplate: string): z.ZodType<ToolArgs, z.ZodTypeDef, unknown> {
  const shape: Record<string, z.ZodTypeAny> = {};
  const re = /\{([^}]+)\}/g;
  let match = re.exec(pathTemplate);
  while (match !== null) {
    const name = match[1] as string;
    shape[name] = z.string().min(1).describe(`Path parameter \`${name}\``);
    match = re.exec(pathTemplate);
  }
  const queryShape: Record<string, z.ZodTypeAny> = {};
  for (const field of COMMON_QUERY_FIELDS) {
    queryShape[field] = z.union([z.string(), z.number(), z.boolean()]).optional();
  }
  shape.query = z.object(queryShape).strict().optional().describe("Optional Google API query parameters");
  shape.body = z.unknown().optional().describe("JSON request body, when the operation accepts one");
  const pathKeys = Object.keys(shape).filter((key) => key !== "query" && key !== "body");

  const schema = z.object(shape).strict().transform((input: Record<string, unknown>): ToolArgs => {
    const pathParams: Record<string, string> = {};
    for (const key of pathKeys) {
      pathParams[key] = String(input[key]);
    }
    const query = (input.query ?? {}) as Record<string, string | number | boolean | undefined>;
    return { pathParams, query, body: input.body };
  });
  return schema as unknown as z.ZodType<ToolArgs, z.ZodTypeDef, unknown>;
}

/** One MCP tool per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = ENDPOINTS.map((endpoint) => {
  const inputSchema = buildInputSchema(endpoint.path);
  return {
    name: toolName(endpoint.operationId),
    description: `Kubernetes Engine API: ${endpoint.method} ${endpoint.path} (${endpoint.operationId}).`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (args: unknown, client: ContainerClient): Promise<unknown> => {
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
export async function callMcpTool(name: string, args: unknown, client: ContainerClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
