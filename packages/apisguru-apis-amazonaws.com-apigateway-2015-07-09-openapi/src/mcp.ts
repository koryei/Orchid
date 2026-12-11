/**
 * Semantic MCP server for Amazon API Gateway (2015-07-09).
 *
 * Every OpenAPI operation becomes exactly one MCP tool. Tool names, methods
 * and paths come from {@link SDK_ENDPOINTS}; each tool's Zod input schema is
 * generated from its path template (`{name}` -> required string) plus the
 * generic query and body fields, and every handler dispatches the real SDK
 * call, so `MCP_TOOLS` covers 100% of the documented endpoint surface.
 */
import { z } from "zod";
import {
  ApiGatewayClient,
  SDK_ENDPOINTS,
  pathParamsOf,
  type EndpointSpec,
  type JsonObject,
} from "./client";

/** Query value accepted by an MCP tool. */
const queryValue = z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]);

/** Input shape shared by every generated tool. */
export const TOOL_INPUT_SHAPE = {
  path: z.record(z.string().min(1)).optional().describe("Path parameters by placeholder name."),
  query: z.record(queryValue).optional().describe("Query string parameters."),
  body: z.unknown().optional().describe("JSON request body."),
};

/** Shape of the generated input schema of one tool. */
export interface ToolInput {
  path?: Record<string, string>;
  query?: Record<string, string | number | boolean | string[]>;
  body?: unknown;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ApiGatewayClient) => Promise<unknown>;
}

let sharedClient: ApiGatewayClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ApiGatewayClient {
  if (sharedClient === null) {
    sharedClient = new ApiGatewayClient();
  }
  return sharedClient;
}

/** Builds the strict Zod schema of one endpoint: path params + query + body. */
export function schemaFor(endpoint: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = { ...TOOL_INPUT_SHAPE };
  if (pathParamsOf(endpoint.path).length > 0) {
    shape.path = z
      .record(z.string().min(1))
      .optional()
      .describe("Path parameters by placeholder name.");
  }
  return z.object(shape).strict();
}

function toolFor(endpoint: EndpointSpec): McpTool {
  const schema = schemaFor(endpoint);
  const required = pathParamsOf(endpoint.path);
  return {
    name: endpoint.operationId,
    description: `${endpoint.operationId}: ${endpoint.method} ${endpoint.path}`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: schema,
    handler: (input: unknown, client?: ApiGatewayClient): Promise<unknown> => {
      const parsed = schema.parse(input) as ToolInput;
      const path = parsed.path ?? {};
      for (const name of required) {
        if (path[name] === undefined) {
          throw new Error(`Missing required path parameter: ${name}`);
        }
      }
      return (client ?? getSharedClient()).call<JsonObject>(endpoint.operationId, {
        p: path,
        q: parsed.query,
        b: parsed.body,
      });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map(toolFor);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ApiGatewayClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
