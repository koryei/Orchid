/**
 * Semantic MCP server for the Adyen Management API (v3).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ManagementServiceClient,
  SDK_ENDPOINTS,
  type EndpointSpec,
  type JsonObject,
  type ManagementServiceClientConfig,
} from "./client";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ManagementServiceClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ManagementServiceClient) => Promise<unknown>;
}

let sharedClient: ManagementServiceClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ManagementServiceClient {
  if (sharedClient === null) {
    sharedClient = new ManagementServiceClient();
  }
  return sharedClient;
}

/** Replaces the shared client, for example after configuring an API key. */
export function configureSharedClient(config: ManagementServiceClientConfig): ManagementServiceClient {
  sharedClient = new ManagementServiceClient(config);
  return sharedClient;
}

/**
 * Builds the strict Zod input schema of an operation: required path
 * parameters, optional query parameters and an optional JSON body.
 */
function buildInputSchema(endpoint: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of endpoint.params) {
    if (param.in === "path") {
      shape[param.name] = z.string().min(1).describe(`Path parameter ${param.name}`);
    } else if (param.in === "query") {
      const base = param.required ? z.union([z.string(), z.number(), z.boolean()]) : z.union([z.string(), z.number(), z.boolean()]).optional();
      shape[param.name] = base.describe(`Query parameter ${param.name}`);
    } else {
      shape[param.name] = z.string().optional().describe(`Header parameter ${param.name}`);
    }
  }
  if (endpoint.hasBody) {
    shape["body"] = z.record(z.unknown()).optional().describe("JSON request body");
  }
  return z.object(shape).strict();
}

/** Splits validated tool input into SDK path, query and body arguments. */
function splitInput(
  endpoint: EndpointSpec,
  input: JsonObject
): { pathParams: Record<string, string>; query: Record<string, string | number | boolean | undefined>; body: JsonObject | undefined } {
  const pathParams: Record<string, string> = {};
  const query: Record<string, string | number | boolean | undefined> = {};
  for (const param of endpoint.params) {
    const value = input[param.name];
    if (value === undefined) continue;
    if (param.in === "path") {
      pathParams[param.name] = String(value);
    } else if (param.in === "query") {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[param.name] = value;
      }
    }
  }
  const rawBody = input["body"];
  const body =
    rawBody !== null && typeof rawBody === "object" && !Array.isArray(rawBody)
      ? (rawBody as JsonObject)
      : undefined;
  return { pathParams, query, body };
}

function defineTool(endpoint: EndpointSpec): McpTool {
  const inputSchema = buildInputSchema(endpoint);
  return {
    name: endpoint.operationId,
    description: `${endpoint.summary}. ${endpoint.method} ${endpoint.path}`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema,
    handler: (input: unknown, client?: ManagementServiceClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      const { pathParams, query, body } = splitInput(endpoint, parsed);
      return active.call(endpoint.method, endpoint.path, { pathParams, query, body });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map(defineTool);

const TOOL_BY_NAME = new Map<string, McpTool>(MCP_TOOLS.map((tool) => [tool.name, tool]));

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return TOOL_BY_NAME.get(name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ManagementServiceClient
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
